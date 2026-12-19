// @vitest-environment node
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedRecipes } from "../data/seedRecipes.js";
import { seedMissing } from "../lib/seed.js";
import { Recipe } from "../models/recipeModel.js";
import { createApp } from "../server.js";

let mongo;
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
  location: { lat: 6.5244, lng: 3.3792 },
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
      ...validRecipe(),
      id: expect.any(String),
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });

    const stored = await Recipe.findById(res.body.id).lean();
    expect(stored.ingredients).toEqual(validRecipe().ingredients);
    expect(stored.location).toEqual({ lat: 6.5244, lng: 3.3792 });
  });

  it("fills optional fields with empty defaults", async () => {
    const { servings, story, dietary, sharedBy, community, ...minimal } = validRecipe();
    const res = await request(app).post("/recipes").send(minimal);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ servings: null, story: "", dietary: [], sharedBy: "", community: "" });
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
      ["country", "ingredients", "location", "name", "prepTimeMinutes", "steps"].sort(),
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

  it.each([
    ["latitude out of range", { lat: 91, lng: 0 }],
    ["longitude out of range", { lat: 0, lng: 181 }],
    ["missing longitude", { lat: 10 }],
    ["not an object", "Lagos"],
    ["a string latitude", { lat: "6.5", lng: 3.3792 }],
    ["a string longitude", { lat: 6.5244, lng: "3.3792" }],
  ])("rejects a location with %s", async (_label, location) => {
    const res = await request(app).post("/recipes").send({ ...validRecipe(), location });

    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ location: expect.any(String) });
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
      location: { lat: 21.03, lng: 105.85 },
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
    });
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
    for (const recipe of res.body) {
      expect(recipe.ingredients.length).toBeGreaterThan(0);
      expect(recipe.story).not.toBe("");
    }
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
});
