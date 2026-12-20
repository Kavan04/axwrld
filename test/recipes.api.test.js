// @vitest-environment node
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedRecipes } from "../data/seedRecipes.js";
import { campusPlaces } from "../lib/campusPlaces.js";
import { seedMissing } from "../lib/seed.js";
import { Recipe } from "../models/recipeModel.js";
import { createApp } from "../server.js";

let mongo;
const CRUMLEY = "way/256787473";
const BRUCE = "way/256787474";
const crumley = campusPlaces("unt").find((place) => place.id === CRUMLEY);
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
  campus: "unt",
  placeId: CRUMLEY,
});

// What the API answers with for validRecipe(): the place comes from the campus map.
const publicFields = () => {
  const { placeId, ...rest } = validRecipe();
  return {
    ...rest,
    place: { id: CRUMLEY, name: "Crumley Hall", code: "CRUM", kind: "residence" },
    location: crumley.location,
    hasPhoto: false,
  };
};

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
    expect(stored.location).toEqual(crumley.location);
    expect(stored.campus).toBe("unt");
  });

  it("places the recipe at the building's centre, ignoring any location the client sends", async () => {
    const res = await request(app)
      .post("/recipes")
      .send({ ...validRecipe(), location: { lat: 1, lng: 2 } });
    expect(res.status).toBe(201);
    expect(res.body.location).toEqual(crumley.location);
    expect(crumley.location.lat).toBeGreaterThan(33.2);
    expect(crumley.location.lat).toBeLessThan(33.22);
  });

  it("fills optional fields with empty defaults", async () => {
    const { servings, story, dietary, community, ...minimal } = validRecipe();
    const res = await request(app).post("/recipes").send(minimal);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ servings: null, story: "", dietary: [], community: "", hasPhoto: false });
  });

  it.each([
    ["missing", undefined, /choose a campus/i],
    ["unknown", "hogwarts", /choose a campus/i],
  ])("rejects a %s campus", async (_label, campus) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), campus });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ campus: expect.stringMatching(/choose a campus/i) });
  });

  it.each([
    ["missing", undefined, /where on campus/i],
    ["not on this campus", "way/1", /isn't on this campus/i],
    ["not text", 42, /where on campus/i],
  ])("rejects a place that is %s", async (_label, placeId, message) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), placeId });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ place: expect.stringMatching(message) });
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
      ["campus", "country", "ingredients", "name", "place", "prepTimeMinutes", "sharedBy", "steps"].sort(),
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
      .send({ ...validRecipe(), name: "Pho", country: "Vietnam", placeId: BRUCE })
      .expect(201);

    const res = await request(app).get("/recipes");

    expect(res.status).toBe(200);
    expect(res.body.map((recipe) => recipe.name)).toEqual(["Pho", "Jollof rice"]);
    expect(res.body[0]).toMatchObject({
      id: expect.any(String),
      country: "Vietnam",
      ingredients: validRecipe().ingredients,
      campus: "unt",
      place: { id: BRUCE, name: "Bruce Hall" },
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
      campus: null,
      place: null,
      hasPhoto: false,
    });
  });

  it("lists only one campus's recipes when asked", async () => {
    await request(app).post("/recipes").send(validRecipe()).expect(201);
    await Recipe.collection.insertOne({ ...publicFields(), campus: "elsewhere", name: "Other", createdAt: new Date() });

    expect((await request(app).get("/recipes?campus=unt")).body.map((recipe) => recipe.name)).toEqual(["Jollof rice"]);
    expect((await request(app).get("/recipes?campus=nowhere")).body).toEqual([]);
    expect(await request(app).get("/recipes").then((res) => res.body.length)).toBe(2);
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
    const places = new Set();
    for (const recipe of res.body) {
      expect(recipe.ingredients.length).toBeGreaterThan(0);
      expect(recipe.story).not.toBe("");
      expect(recipe.campus).toBe("unt");
      expect(recipe.place.kind).toMatch(/residence|union/);
      places.add(recipe.place.id);
    }
    expect(places.size).toBe(16);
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
    await expect(seedMissing([{ ...seedRecipes[0], placeId: "way/1" }])).rejects.toThrow(/invalid/);
  });

  it("move starter recipes saved before campuses existed onto their campus place", async () => {
    const { campus, placeId, ...old } = seedRecipes[0];
    await Recipe.collection.insertOne({ ...old, location: { lat: 10, lng: 10 }, createdAt: new Date() });

    expect(await seedMissing([seedRecipes[0]])).toBe(0);
    const stored = await Recipe.findOne({ name: old.name }).lean();
    expect(stored.campus).toBe("unt");
    expect(stored.place.id).toBe(placeId);
    expect(stored.location).toEqual(campusPlaces("unt").find((place) => place.id === placeId).location);
  });

  it("leave a student's own recipe alone even if it has no campus", async () => {
    const { campus, placeId, ...old } = seedRecipes[0];
    await Recipe.collection.insertOne({ ...old, sharedBy: "Ana", location: { lat: 10, lng: 10 }, createdAt: new Date() });

    expect(await seedMissing([seedRecipes[0]])).toBe(0);
    const stored = await Recipe.findOne({ name: old.name }).lean();
    expect(stored.campus).toBeUndefined();
    expect(stored.location).toEqual({ lat: 10, lng: 10 });
  });
});
