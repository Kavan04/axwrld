// One command for a demo or local development: starts a local MongoDB (data kept in
// .mongo-data/), adds the starter recipes, and runs the API and the Vite frontend.
// Usage: npm run demo   then open http://localhost:3000. Stop it with Ctrl+C.
import { mkdirSync } from "node:fs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createServer as createViteServer } from "vite";
import { protectLocations, seedMissing } from "../lib/seed.js";
import { createApp } from "../server.js";
import { mongoDataDir } from "./mongoDataDir.js";

const apiPort = Number(process.env.PORT) || 5050;
const webPort = Number(process.env.WEB_PORT) || 3000;
const dbPath = mongoDataDir(import.meta.url);
mkdirSync(dbPath, { recursive: true });

console.log("Starting MongoDB (the first run downloads it, which can take a minute)…");
const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: "wiredTiger" } });
await mongoose.connect(mongo.getUri("axwrld"));

const added = await seedMissing();
console.log(added ? `Added ${added} starter recipes.` : "Starter recipes already loaded.");
const moved = await protectLocations();
if (moved) console.log(`Moved ${moved} pins to city level.`);

const corsOrigins = [`http://localhost:${webPort}`, `http://127.0.0.1:${webPort}`];
const api = createApp({ corsOrigins }).listen(apiPort);
await new Promise((resolve, reject) => {
  api.once("listening", resolve);
  api.once("error", reject);
});

process.env.VITE_API_URL ||= `http://localhost:${apiPort}`;
const vite = await createViteServer({ server: { port: webPort, strictPort: true } });
await vite.listen();

console.log(`\naxwrld is running:\n  App  http://localhost:${webPort}\n  API  http://localhost:${apiPort}/recipes\n`);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await vite.close();
  api.close();
  await mongoose.disconnect();
  await mongo.stop({ doCleanup: false });
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
