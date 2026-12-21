# Axwrld
## Problem Statement

In an increasingly globalized society, traditional recipes and cultural culinary practices are fading away. Generational gaps, migration, and the convenience of fast food contribute to a disconnect from authentic, home-cooked flavors and the culinary knowledge passed down through generations. Many individuals lack access to the necessary ingredients, time, or guidance to recreate these cherished dishes.

## Our Solution

Axwrld addresses this issue by providing a digital culinary map where users can discover authentic dishes from around the globe, accompanied by their cultural histories. Our platform features an **AI Chef** that customizes recipes to meet individual dietary requirements, empowering users to recreate these traditional dishes effortlessly.

## What Sets Axwrld Apart?

Unlike typical recipe applications, Axwrld prioritizes authenticity and cultural context. Each recipe not only provides insights into its origins but also explores its cultural significance, allowing users to engage with global flavors in a personal and meaningful way. The **AI Chef** enhances this experience by tailoring recipes for health-conscious users while maintaining the integrity of the original dish.

## How We Made It Happen (Technical Overview)

### Global Recipe Map
The **Global Recipe Map** forms the foundation of Axwrld, allowing users to explore recipes by region, culture, and cuisine. Each recipe is geotagged, enabling easy discovery based on geographic locations. Here’s how it works:
- **Geolocation & Tagging**: Recipes are associated with geographic metadata that links them to specific locations worldwide. Users can also contribute by tagging and uploading their own family recipes, creating a community-driven map that evolves over time.
- **Crowdsourced Data**: Users are encouraged to submit recipes, contributing ingredients and cooking instructions. Each submission undergoes a review process to ensure authenticity, maintaining the platform's focus on cultural accuracy.
- **Map Navigation**: The interactive recipe map features a zoomable interface, allowing users to search by region, country, or cuisine type. Filtering options make it simple to find recipes based on dietary needs, ingredient availability, and cooking style.

### AI Chef
The **AI Chef** serves as a smart recipe assistant that personalizes suggestions based on users' dietary preferences, available ingredients, and nutritional needs. Utilizing machine learning and natural language processing, the AI Chef enhances the culinary experience by empowering users to make informed, healthy, and culturally authentic choices. Specifically, the AI Chef is powered by Ollama's Llama3 model, which processes a JSON file containing relevant recipe data to help the AI learn about various cooking styles and methods from different cultures.
- **Natural Language Processing (NLP)**: The AI Chef uses NLP to interpret user inputs, such as dietary restrictions (e.g., vegan, gluten-free), available ingredients, or taste preferences. The NLP engine processes this information to recommend suitable recipes or adapt existing ones.
- **Machine Learning Customization**: Through machine learning algorithms, the AI Chef provides personalized recommendations, leveraging data from previous user interactions and preferences. It learns over time, improving suggestions and enhancing user satisfaction.
- **Nutritional Guidance**: The AI Chef analyzes recipes using a built-in nutritional database, offering insights such as calorie counts and macronutrient information. Users receive dietary suggestions tailored to their goals, like balanced meals or high-protein options.

### Cultural Insights Module
The **Cultural Insights Module** enhances the user experience by providing historical and cultural context for each recipe. This module underscores the importance of culinary heritage and educates users on the cultural significance of traditional dishes.
- **Curated Cultural Content**: Each recipe includes an overview of its cultural background, detailing its origins, historical context, and significance within its originating culture. This information is gathered from both research and user contributions.
- **Storytelling Integration**: Users can access stories, anecdotes, or family histories associated with specific recipes, fostering a deeper understanding and appreciation of the dish. This narrative aspect enhances engagement and connection.
- **Dynamic Content Updates**: The Cultural Insights Module is regularly updated with user-submitted stories and facts, creating a living archive of culinary traditions. Moderation ensures the quality, accuracy, and authenticity of the content.

Together, these components offer an immersive, culturally enriched cooking experience that connects users to the world’s culinary heritage. By integrating AI, interactive maps, and cultural storytelling, Axwrld makes global recipes accessible, relevant, engaging, and profoundly personal.


### Tech Stack

1. **Backend** (repository root): Node.js, Express, Mongoose
2. **Database**: MongoDB. `nutrients.json` and `recipe.json` are static data for the AI Chef.
3. **Frontend** (`src/`): React and MapLibre GL (globe projection), built with Vite. Earth imagery from NASA Blue Marble via GIBS, country outlines and cities from Natural Earth (all public domain)
4. **AI Chef** (phase 2): Python, Flask and Ollama (`main.py`)

## Taste the world (phase 1, v2)

axwrld is a cultural food-sharing globe. People share the dishes they grew up with, pinned to the place the dish comes from, so anyone can discover a culture's home cooking and find out how to get the ingredients nearby. "Josh" shares his shakshuka from Tunis; it appears on Tunisia on the 3D globe, and anyone can spin over, open it and read the story behind it.

> Version 1 (`v1` branch, tag `v1.0.0`) tagged dishes to buildings on a 3D UNT campus. This version keeps that interface and puts the dishes on the whole world.

What you can do:

- **Explore the globe.** The first screen floats over the turning Earth. **Explore the globe** opens it; countries with dishes are tinted, and each place carries a marker with who shared there and how many dishes. Tap any country to open it.
- **Surprise me.** Picks a random country with dishes, then a random dish from it, and spins the globe eastward to find it: it pulls back, turns, and dives in before opening the dish with "You landed in Tunis, Tunisia. Tonight: Shakshuka." **Spin again** picks another (never the same one twice in a row). With filters on, it only lands on matching dishes, so "a random vegan dish under 30 minutes" is one tap. Grabbing the globe mid-spin skips to the end; under reduced motion it jumps straight there.
- **Open a country or a place.** A country (`/?country=TUN`) or a place (`/?place=TUN:Tunis`) shows its dishes, the people sharing there, and **Share a dish from …** with the pin already placed.
- **Discover.** Search dishes, people, cities, countries, cultures and ingredients (accents and case are ignored). Filter by **Easy to source**, **30 min or less**, dietary needs (vegetarian, vegan, gluten-free, dairy-free, nut-free, halal, kosher) and culture, and sort by **Newest**, **Quickest**, **Easiest to source** or **A to Z**. The globe shows the same matches. **Countries cooking** lists the countries with the most dishes. `/` jumps to search.
- **Read a dish.** A photo (or a lettered card), who shared it and where it is from, time, servings, dietary tags, the story, ingredients grouped by where to get them (**Local**, **Grocery store**, **Specialty or online**, each with an optional "where to find it" note), and numbered steps. **More from …** opens its city or country; **Copy link to this dish** copies `/?recipe=<id>`.
- **Share a dish.** Add a photo (shrunk in the browser before upload), the dish, its culture, **where it's from** (search 1,250 cities or tap the globe; the pin can be dragged, and an optional place name covers a town that is not listed), time, ingredients with where to get each, steps, dietary tags, the story, your name (remembered for next time) and an optional campus group. The culture fills in from the pin's country. Escape or Cancel asks before throwing away a started dish. Everything works with the keyboard.

The Earth is NASA's Blue Marble (shaded relief and sea-floor depth) on black space with stars baked into two still images. The globe only turns and zooms (no tilting or twisting), and only as far as region level.

**Privacy.** The map never gets close enough to show streets or homes: zoom stops at level 6, and the only things kept from the street map are the names of countries, cities and seas. Pins are never stored where they were tapped either. A pin moves to the nearest listed city in its country (within 50 km), or away from cities to a quarter-degree grid (about 28 km), on the server (`publicLocation` in `shared/geo.js`) and already in the browser as you place it, so you see where it will be shown. `npm run demo`, `npm run seed` and the API server move pins saved by earlier versions the same way when they start.

The interface follows Apple's design language: system type, translucent glass surfaces over the globe (solid when the system asks for reduced transparency), a sheet that sits beside the globe on a desktop and rises from the bottom on a phone, and quick, critically damped motion that becomes a plain change under reduced motion. Its colours come from the kitchen (`src/palette.js`): ube for actions, a dusk gradient for Surprise me, and a food colour per filter (Vegan is matcha, Gluten-free saffron), all with text at WCAG AA contrast. Every camera move starts and ends at rest (`src/world/motion.js`), and the welcome globe coasts to a stop rather than halting.

**Places.** `public/world/` holds Natural Earth's 177 country outlines (1:110m) and its 1,251 populated places (1:50m), slimmed by `npm run fetch-world`. The server names every pin itself from these (`shared/geo.js`): a listed city within 25 km wins, otherwise the country under the pin (with its nearest city if that is within 50 km and in the same country), otherwise the nearest city within 400 km for small islands. A pin in open water is refused. The browser sends only the pin and an optional place name; the country always comes from the map.

### Quick start: one command

You need Node.js `^20.19.0` or `>=22.12.0`.

```bash
npm install
npm run demo
```

Open **http://localhost:3000**. The globe needs an internet connection for its imagery (NASA GIBS) and place names (OpenFreeMap); neither needs a key. `npm run demo` starts a local MongoDB (data kept in `.mongo-data/`, which is git-ignored), adds the starter recipes, and runs the API on port 5050 and the frontend on port 3000. The first run downloads MongoDB, which can take a minute. Stop it with Ctrl+C. `PORT` and `WEB_PORT` change the two ports, and `MONGO_DATA_DIR` the data folder.

To start over with only the starter recipes, stop the demo and delete `.mongo-data/`.

### Starter recipes

`data/seedRecipes.js` holds 32 starter recipes so the globe is not empty on day one: the 15 dishes in `recipe.json` (India, Nigeria, Nepal) plus 17 more from Mexico, Japan, Italy, Ethiopia, South Korea, Lebanon, Vietnam, Peru, the Philippines, Morocco, Brazil, China, Jamaica, Greece, Turkey, Poland and Venezuela. Each has a short cultural note, dietary tags that match its ingredients as written, and ingredient sourcing that assumes a typical US college town. Each is pinned to a city in its own country, and shown as "axwrld starter recipe", never as a person.

`npm run seed` adds any starter recipe that is not in the database yet (matched by name and country). Running it again adds nothing, and it never changes a recipe someone already saved. Starter recipes saved by an earlier version (with no place, or on a v1 campus building) are moved back to their place in the world; a person's own recipe is never touched.

### Running the pieces separately

Use this to run against your own MongoDB (a local install, Docker or MongoDB Atlas).

1. **MongoDB.** The server reads its connection string only from `MONGODB_URL` and refuses to start without it; no connection string is stored in the repository. Either run `npm run db:dev` (a local MongoDB on port 27017, data in `.mongo-data/`) and use `export MONGODB_URL="mongodb://127.0.0.1:27017/axwrld"`, or point it at your own:
   ```bash
   export MONGODB_URL="mongodb+srv://<user>:<password>@<cluster>/axwrld"
   ```
2. **Starter recipes (optional):** `npm run seed`
3. **API server:** `npm run server` (listens on **http://localhost:5050**; port 5000 is avoided because macOS uses it for AirPlay Receiver)
4. **Frontend:** `npm run dev`, then open **http://localhost:3000**. If the API runs elsewhere, set `VITE_API_URL` (for example `VITE_API_URL=http://localhost:6060 npm run dev`) and add the frontend's origin to `CORS_ORIGIN`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `MONGODB_URL` | (required) | MongoDB connection string |
| `PORT` | `5050` | Port the API listens on |
| `CORS_ORIGIN` | `http://localhost:3000,http://127.0.0.1:3000` | Comma-separated browser origins allowed to call the API |
| `VITE_API_URL` | `http://localhost:5050` | Where the frontend finds the API |

### API

- `GET /recipes` lists recipes, newest first, at most 1000. Photos are left out; `hasPhoto` says whether there is one.
- `GET /recipes/:id/photo` returns a recipe's photo as an image, or `404`.
- `GET /recipes/:id` returns one recipe, or `404 { "error": "Recipe not found." }`. Shared links use it to open a recipe that is past the 1000 cap.
- `POST /recipes` saves a recipe and returns `201` with it, or `400` with `{ "error": "Invalid fields: …", "fields": { "<field>": "<message>" } }`. Example body:
  ```json
  {
    "name": "Jollof rice",
    "country": "Nigeria",
    "prepTimeMinutes": 75,
    "servings": 6,
    "ingredients": [
      { "name": "rice", "sourcing": "grocery" },
      { "name": "tomato", "sourcing": "local" },
      { "name": "scotch bonnet", "sourcing": "specialty", "note": "African market" }
    ],
    "steps": "Blend the peppers.\nFry the base, then simmer the rice in it.",
    "story": "Eaten across West Africa.",
    "dietary": ["dairy-free", "gluten-free"],
    "sharedBy": "Tolu",
    "community": "African Students Association",
    "location": { "lat": 6.5244, "lng": 3.3792 },
    "placeName": "Lagos Island",
    "photo": "data:image/jpeg;base64,…"
  }
  ```
  Required: `name`, `country`, `prepTimeMinutes` (whole minutes, 1 to 10080), `ingredients` (1 to 50), `steps`, `sharedBy`, and `location` (`lat` and `lng` as numbers, on land or near a city; it is stored at city level, see Privacy). Optional: `servings` (1 to 100), `story`, `dietary`, `community`, `placeName` (up to 80 characters, shown instead of the city), `photo` (a JPEG, PNG or WebP data URL of at most 450 KB). The response carries `place`: `city` (the place name, or the nearest listed city, or empty), `country` and `code` (ISO 3166 alpha-3), worked out on the server.

  - `sourcing` is `local`, `grocery` or `specialty`, and defaults to `grocery`. An ingredient may also be a plain string, which is saved as a grocery-store item. Names and notes are trimmed, and duplicate names are dropped case-insensitively (the first one wins).
  - `dietary` takes `vegetarian`, `vegan`, `gluten-free`, `dairy-free`, `nut-free`, `halal` and `kosher`. A vegan recipe is also saved as vegetarian and dairy-free, so the Vegetarian filter finds it.
  - Recipes saved by the earlier version, whose ingredients were plain strings, are returned in the same shape as new ones.

  These ingredient tags, with their sourcing and dietary data, are the input for the phase-2 AI Chef's substitutions.

### Tests and build

```bash
npm test        # API tests (against an in-memory MongoDB), shared-logic tests, and frontend tests
npm run build   # production build of the frontend into build/
npm run fetch-world   # re-download and slim the Natural Earth data in public/world/
```

## AI Chef (phase 2)

```bash
# Pull the Llama3 model
Ollama pull llama3

# List available models
Ollama list

# Serve the model
Ollama serve

# Run the Llama3 model
Ollama run llama3

# Activate the virtual environment
source venv/bin/activate  # Adjust based on your OS and setup

# Run the main Python application
python3 main.py
```

Test the api calls in postman using POST requests from Scratch.txt
