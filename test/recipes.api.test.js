// @vitest-environment node
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedRecipes } from "../data/seedRecipes.js";
import { protectLocations, seedMissing } from "../lib/seed.js";
import { loadWorld } from "../lib/world.js";
import { validateRecipe } from "../shared/validateRecipe.js";
import { Recipe } from "../models/recipeModel.js";
import { createApp } from "../server.js";

let mongo;
const LAGOS = { lat: 6.5244, lng: 3.3792 };
// Where Lagos is in the city list: a pin is stored there, never where it was tapped.
const LAGOS_CITY = { lat: 6.4452, lng: 3.3896 };
// A 1×1 transparent PNG.
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
const app = createApp({ corsOrigins: ["http://localhost:3000"] });

const validRecipe = () => ({
  name: "Jollof rice",
  country: "Nigeria",
  prepTimeMinutes: 75,
  servings: 6,
  ingredients: [
    { name: "rice", sourcing: "grocery", note: "" },
    { name: "tomato", sourcing: "local", note: "" },
    { name: "scotch bonnet", sourcing: "specialty", note: "African market" },
  ],
  steps: "Blend the peppers, fry the base, then simmer the rice in it.",
  story: "Eaten across West Africa.",
  dietary: ["gluten-free", "dairy-free"],
  sharedBy: "Tolu",
  community: "African Students Association",
  location: LAGOS,
});

// What the API answers with for validRecipe(): the place is named from the world map.
const publicFields = () => ({
  ...validRecipe(),
  location: LAGOS_CITY,
  place: { city: "Lagos", country: "Nigeria", code: "NGA" },
  hasPhoto: false,
});

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri("axwrld-test"));
}, 120_000);

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

beforeEach(async () => {
  await Recipe.deleteMany({});
});

describe("POST /recipes", () => {
  it("saves a valid recipe and returns 201 with it", async () => {
    const res = await request(app).post("/recipes").send(validRecipe());

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      ...publicFields(),
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const stored = await Recipe.findById(res.body.id).lean();
    expect(stored.ingredients).toEqual(validRecipe().ingredients);
    expect(stored.location).toEqual(LAGOS_CITY);
    expect(stored.place).toEqual({ city: "Lagos", country: "Nigeria", code: "NGA" });
  });

  it.each([
    ["near a listed city", { lat: 27.71, lng: 85.32 }, { city: "Kathmandu", country: "Nepal", code: "NPL" }],
    ["away from any listed city", { lat: 38.5, lng: -98.8 }, { city: "", country: "United States", code: "USA" }],
    ["in a country too small for the world outlines", { lat: 1.29, lng: 103.85 }, { city: "Singapore", country: "Singapore", code: "SGP" }],
  ])("names the place from the map when pinned %s", async (_label, location, place) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), location });
    expect(res.status).toBe(201);
    expect(res.body.place).toEqual(place);
  });

  it("uses the sharer's own place name, but always the map's country", async () => {
    const res = await request(app)
      .post("/recipes")
      .send({ ...validRecipe(), location: { lat: 33.21, lng: -97.15 }, placeName: "  Denton, Texas ", place: { country: "Fake" } });
    expect(res.status).toBe(201);
    expect(res.body.place).toEqual({ city: "Denton, Texas", country: "United States", code: "USA" });
    expect(res.body.placeName).toBeUndefined();
  });

  it.each([
    ["near a listed city, at that city", { lat: 27.69, lng: 85.29 }, { lat: 27.7186, lng: 85.3147 }],
    ["away from any city, on a quarter-degree grid", { lat: 38.51, lng: -98.81 }, { lat: 38.5, lng: -98.75 }],
    ["near a city with a name of its own, still at that city", { lat: 33.21, lng: -97.15 }, { lat: 33.25, lng: -97.25 }],
  ])("never stores the exact spot: a pin %s", async (_label, location, stored) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), location, placeName: "Home" });
    expect(res.status).toBe(201);
    expect(res.body.location).toEqual(stored);
    expect((await Recipe.findById(res.body.id).lean()).location).toEqual(stored);
  });

  it("rejects a pin out at sea", async () => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), location: { lat: -30, lng: -140 } });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ location: expect.stringMatching(/out at sea/) });
  });

  it.each([
    ["missing", undefined, /search for a city or tap the globe/],
    ["latitude out of range", { lat: 91, lng: 0 }, /latitude between/],
    ["longitude out of range", { lat: 0, lng: 181 }, /longitude between/],
    ["a string latitude", { lat: "6.5", lng: 3.3792 }, /latitude between/],
    ["not an object", "Lagos", /search for a city/],
  ])("rejects a location that is %s", async (_label, location, message) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), location });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ location: expect.stringMatching(message) });
  });

  it("rejects a place name that is too long", async () => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), placeName: "x".repeat(81) });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ placeName: expect.stringMatching(/80 characters/) });
  });

  it("fills optional fields with empty defaults", async () => {
    const { servings, story, dietary, community, ...minimal } = validRecipe();
    const res = await request(app).post("/recipes").send(minimal);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ servings: null, story: "", dietary: [], community: "", hasPhoto: false });
  });

  it("requires the sharer's name", async () => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), sharedBy: "   " });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ sharedBy: expect.stringMatching(/required/) });
  });

  it("stores a photo, leaves it out of lists and serves it on its own", async () => {
    const created = await request(app).post("/recipes").send({ ...validRecipe(), photo: PNG }).expect(201);
    expect(created.body.hasPhoto).toBe(true);
    expect(created.body.photo).toBeUndefined();

    const list = await request(app).get("/recipes");
    expect(list.body[0].hasPhoto).toBe(true);
    expect(list.body[0].photo).toBeUndefined();
    expect((await request(app).get(`/recipes/${created.body.id}`)).body.hasPhoto).toBe(true);

    const photo = await request(app).get(`/recipes/${created.body.id}/photo`);
    expect(photo.status).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");
    expect(photo.body.subarray(1, 4).toString()).toBe("PNG");
  });

  it("answers 404 for the photo of a recipe without one, or of no recipe", async () => {
    const created = await request(app).post("/recipes").send(validRecipe()).expect(201);
    expect((await request(app).get(`/recipes/${created.body.id}/photo`)).status).toBe(404);
    expect((await request(app).get("/recipes/000000000000000000000000/photo")).status).toBe(404);
    expect((await request(app).get("/recipes/nope/photo")).status).toBe(404);
  });

  it.each([
    ["not an image", "data:text/html;base64,PGgxPg==", /JPEG, PNG or WebP/],
    ["a plain URL", "https://example.com/a.jpg", /JPEG, PNG or WebP/],
    ["too large", `data:image/jpeg;base64,${"A".repeat(620_000)}`, /KB or smaller/],
  ])("rejects a photo that is %s", async (_label, photo, message) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), photo });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ photo: expect.stringMatching(message) });
  });

  it("accepts plain ingredient names from older clients as grocery-store items", async () => {
    const res = await request(app)
      .post("/recipes")
      .send({ ...validRecipe(), ingredients: ["  Rice ", "rice", "", "   ", "Tomato  paste", "TOMATO PASTE", "onion"] });

    expect(res.status).toBe(201);
    expect(res.body.ingredients).toEqual([
      { name: "Rice", sourcing: "grocery", note: "" },
      { name: "Tomato paste", sourcing: "grocery", note: "" },
      { name: "onion", sourcing: "grocery", note: "" },
    ]);
  });

  it("de-duplicates ingredients by name, keeping the first one's source and note", async () => {
    const res = await request(app)
      .post("/recipes")
      .send({
        ...validRecipe(),
        ingredients: [
          { name: " Okra ", sourcing: "local", note: "  farmers   market " },
          { name: "okra", sourcing: "specialty" },
          { name: "salt" },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.ingredients).toEqual([
      { name: "Okra", sourcing: "local", note: "farmers market" },
      { name: "salt", sourcing: "grocery", note: "" },
    ]);
  });

  it("marks a vegan recipe as vegetarian and dairy-free too, in a fixed order", async () => {
    const res = await request(app)
      .post("/recipes")
      .send({ ...validRecipe(), dietary: ["gluten-free", "vegan", "vegan"] });

    expect(res.status).toBe(201);
    expect(res.body.dietary).toEqual(["vegetarian", "vegan", "gluten-free", "dairy-free"]);
  });

  it("rejects an empty body and names every invalid field", async () => {
    const res = await request(app).post("/recipes").send({});

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fields).sort()).toEqual(
      ["country", "ingredients", "location", "name", "prepTimeMinutes", "sharedBy", "steps"].sort(),
    );
    expect(res.body.error).toMatch(/invalid fields: .*name/i);
    expect(await Recipe.countDocuments()).toBe(0);
  });

  it.each([
    ["one free-text string", "rice, tomato, onion", /list/i],
    ["only blank names", ["  ", ""], /at least one/i],
    ["a number", [42], /name or an object/i],
    ["a name that is not text", [{ name: 42 }], /must be text/i],
    ["an unknown source", [{ name: "rice", sourcing: "moon" }], /local, grocery or specialty/i],
    ["a note that is too long", [{ name: "rice", note: "x".repeat(121) }], /120 characters/],
    ["a name that is too long", ["x".repeat(61)], /60 characters/],
  ])("rejects ingredients given as %s", async (_label, ingredients, message) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), ingredients });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ ingredients: expect.stringMatching(message) });
  });

  it("rejects more than 50 ingredients", async () => {
    const ingredients = Array.from({ length: 51 }, (_, i) => `item ${i}`);
    const res = await request(app).post("/recipes").send({ ...validRecipe(), ingredients });
    expect(res.status).toBe(400);
    expect(res.body.fields.ingredients).toMatch(/no more than 50/);
  });

  it.each([0, -5, 2.5, "soon", null, 20000])("rejects preparation time %s", async (prepTimeMinutes) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), prepTimeMinutes });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ prepTimeMinutes: expect.any(String) });
  });

  it.each([0, 101, 2.5, "lots"])("rejects servings %s", async (servings) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), servings });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ servings: expect.any(String) });
  });

  it.each([null, "", "  "])("treats servings %j as not given", async (servings) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), servings });
    expect(res.status).toBe(201);
    expect(res.body.servings).toBeNull();
  });

  it.each([
    ["an unknown tag", ["paleo"]],
    ["a string instead of a list", "vegan"],
  ])("rejects dietary tags given as %s", async (_label, dietary) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), dietary });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ dietary: expect.stringMatching(/chosen from/) });
  });

  it.each([
    ["story", "x".repeat(2001), /2000 characters/],
    ["sharedBy", "x".repeat(61), /60 characters/],
    ["community", "x".repeat(81), /80 characters/],
    ["story", 42, /must be text/],
  ])("rejects an invalid %s", async (field, value, message) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), [field]: value });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ [field]: expect.stringMatching(message) });
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await request(app)
      .post("/recipes")
      .set("Content-Type", "application/json")
      .send('{"name": ');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/json/i);
  });
});

describe("GET /recipes", () => {
  it("lists saved recipes for the map, newest first", async () => {
    await request(app).post("/recipes").send(validRecipe()).expect(201);
    await request(app)
      .post("/recipes")
      .send({ ...validRecipe(), name: "Pho", country: "Vietnam", location: { lat: 21.03, lng: 105.85 } })
      .expect(201);

    const res = await request(app).get("/recipes");

    expect(res.status).toBe(200);
    expect(res.body.map((recipe) => recipe.name)).toEqual(["Pho", "Jollof rice"]);
    expect(res.body[0]).toMatchObject({
      id: expect.any(String),
      country: "Vietnam",
      ingredients: validRecipe().ingredients,
      location: { lat: 21.0353, lng: 105.8481 },
      place: { city: "Hanoi", country: "Vietnam", code: "VNM" },
    });
    expect(res.body[0]._id).toBeUndefined();
    expect(res.body[0].__v).toBeUndefined();
  });

  it("returns recipes saved before sourcing existed in the current shape", async () => {
    // Write straight to the collection, the way the earlier version stored recipes.
    await Recipe.collection.insertOne({
      name: "Pierogi",
      country: "Poland",
      prepTimeMinutes: 90,
      ingredients: ["flour", "potato"],
      steps: "Make the dough, fill, boil.",
      location: { lat: 52.2297, lng: 21.0122 },
      createdAt: new Date(),
    });

    const res = await request(app).get("/recipes");

    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({
      name: "Pierogi",
      ingredients: [
        { name: "flour", sourcing: "grocery", note: "" },
        { name: "potato", sourcing: "grocery", note: "" },
      ],
      servings: null,
      story: "",
      dietary: [],
      sharedBy: "",
      community: "",
      place: null,
      hasPhoto: false,
    });
  });

  it("hides the campus fields of recipes saved by the campus version", async () => {
    await Recipe.collection.insertOne({
      ...publicFields(),
      campus: "unt",
      place: { id: "way/1", name: "Crumley Hall", code: "CRUM", kind: "residence" },
      createdAt: new Date(),
    });
    const [recipe] = (await request(app).get("/recipes")).body;
    expect(recipe.campus).toBeUndefined();
    expect(recipe.place).toBeNull();
  });

  it("returns an empty list when nothing is saved", async () => {
    const res = await request(app).get("/recipes");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("allows the frontend dev origin through CORS", async () => {
    const res = await request(app).get("/recipes").set("Origin", "http://localhost:3000");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
  });

  it("does not allow other origins through CORS", async () => {
    const res = await request(app).get("/recipes").set("Origin", "https://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("GET /recipes/:id", () => {
  it("returns one recipe", async () => {
    const created = await request(app).post("/recipes").send(validRecipe()).expect(201);

    const res = await request(app).get(`/recipes/${created.body.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(created.body);
  });

  it.each(["000000000000000000000000", "not-an-id"])("answers 404 for %s", async (id) => {
    const res = await request(app).get(`/recipes/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Recipe not found." });
  });
});

describe("starter recipes", () => {
  it("are all valid and add once, without duplicating on a second run", async () => {
    expect(await seedMissing()).toBe(seedRecipes.length);
    const first = await Recipe.find().sort({ _id: 1 }).lean();
    expect(first.every((recipe) => recipe.createdAt instanceof Date && recipe.updatedAt instanceof Date)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await seedMissing()).toBe(0);
    expect(await Recipe.find().sort({ _id: 1 }).lean()).toEqual(first);
    expect(await Recipe.countDocuments()).toBe(seedRecipes.length);

    const res = await request(app).get("/recipes");
    expect(res.body).toHaveLength(seedRecipes.length);
    const countries = new Set();
    for (const recipe of res.body) {
      expect(recipe.ingredients.length).toBeGreaterThan(0);
      expect(recipe.story).not.toBe("");
      expect(recipe.place.country).toBeTruthy();
      countries.add(recipe.place.country);
    }
    // The place the map names is the country the dish is from, for every starter recipe.
    for (const recipe of res.body) expect(recipe.place.country).toBe(recipe.country);
    expect(countries.size).toBe(20);
  });

  it("do not overwrite a recipe someone already saved under the same name and country", async () => {
    const mine = { ...validRecipe(), name: seedRecipes[0].name, country: seedRecipes[0].country, story: "Mine" };
    await request(app).post("/recipes").send(mine).expect(201);

    const before = await Recipe.findOne({ name: mine.name }).lean();
    await new Promise((resolve) => setTimeout(resolve, 5));

    expect(await seedMissing()).toBe(seedRecipes.length - 1);
    const stored = await Recipe.findOne({ name: mine.name }).lean();
    expect(stored).toEqual(before);
  });

  it("refuse to load an invalid starter recipe", async () => {
    await expect(seedMissing([{ ...seedRecipes[0], location: { lat: 200, lng: 0 } }])).rejects.toThrow(/invalid/);
  });

  it.each([
    ["the first version, with no place", {}],
    ["the campus version, on a campus building", { campus: "unt", place: { id: "way/1", name: "Crumley Hall", code: "CRUM", kind: "residence" }, location: { lat: 33.21, lng: -97.15 } }],
  ])("give starter recipes saved by %s their world place back", async (_label, extra) => {
    const raw = seedRecipes[0];
    await Recipe.collection.insertOne({ ...raw, location: { lat: 10, lng: 10 }, ...extra, createdAt: new Date() });

    expect(await seedMissing([raw])).toBe(0);
    const stored = await Recipe.findOne({ name: raw.name }).lean();
    expect(stored.campus).toBeUndefined();
    expect(stored.location).toEqual(validateRecipe(raw, { world: loadWorld() }).value.location);
    expect(stored.place).toEqual({ city: "Hyderabad", country: "India", code: "IND" });
  });

  it("leave a student's own recipe alone", async () => {
    const raw = seedRecipes[0];
    await Recipe.collection.insertOne({ ...raw, sharedBy: "Ana", location: { lat: 10, lng: 10 }, createdAt: new Date() });

    expect(await seedMissing([raw])).toBe(0);
    const stored = await Recipe.findOne({ name: raw.name }).lean();
    expect(stored.place).toBeUndefined();
    expect(stored.location).toEqual({ lat: 10, lng: 10 });
  });
});

describe("protectLocations", () => {
  it("moves pins saved at an exact spot to city level, once, and leaves city-level pins alone", async () => {
    const exact = { ...publicFields(), location: { lat: 6.5301, lng: 3.3712 }, createdAt: new Date() };
    const away = { ...publicFields(), name: "Far", location: { lat: 38.51, lng: -98.81 }, place: null, createdAt: new Date() };
    const already = { ...publicFields(), name: "Done", createdAt: new Date() };
    await Recipe.collection.insertMany([exact, away, already]);

    expect(await protectLocations()).toBe(2);
    const byName = Object.fromEntries((await Recipe.find().lean()).map((recipe) => [recipe.name, recipe.location]));
    expect(byName).toEqual({ "Jollof rice": LAGOS_CITY, Far: { lat: 38.5, lng: -98.75 }, Done: LAGOS_CITY });
    expect(await protectLocations()).toBe(0);
  });
});
