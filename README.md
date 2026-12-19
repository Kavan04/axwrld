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
3. **Frontend** (`src/`): React, React-Leaflet, Leaflet and Leaflet.markercluster, built with Vite
4. **AI Chef** (phase 2): Python, Flask and Ollama (`main.py`)

## The recipe map (phase 1)

axwrld is a community map of home cooking, built as a campus connector. Students pin the dishes they grew up with (or love) where those dishes come from, and classmates discover them, along with how easy every ingredient is to find nearby.

What you can do on the page:

- **Explore the map.** Every recipe is a pin at its place of origin. Nearby pins group into numbered clusters that split apart as you zoom in. Select a pin, or a recipe in the list, to open it.
- **Search and filter.** Search by dish, country, campus group or ingredient (accents and case are ignored). Filter by dietary needs (vegetarian, vegan, gluten-free, dairy-free, nut-free, halal, kosher), country, total time, campus group, and **Easy to source only** (every ingredient is local or at a regular grocery store). The map and the list always show the same matches.
- **Read a recipe.** The full view shows the dish's story, its dietary tags, servings and time, numbered steps, who shared it and their campus group, and its ingredients grouped by where to get them:
  - **Local**: farmers market, campus garden, or easy to grow
  - **Grocery store**: any regular supermarket
  - **Specialty or online**: an international market, or order it online

  Each ingredient can carry a short "where to find it" note (for example "Latin market on Main St"), and a bar shows at a glance how much of the shopping is easy.
- **Share a recipe.** The address bar follows the open recipe (`/?recipe=<id>`), and **Copy link to this recipe** copies it, so a link dropped in a group chat opens straight to the dish.
- **Pin a recipe.** Choose **Pin a recipe**, then click the map where the dish comes from (or drag the green pin, or pan and choose **Use map centre**). Add ingredients one at a time with where to get each, steps one per line, any dietary tags, and optionally the story behind it, your name and your campus group. The new recipe opens as soon as it is saved. Everything works with the keyboard.

The header counts recipes, countries and contributors (people who shared under a name).

### Quick start: one command

You need Node.js `^20.19.0` or `>=22.12.0`.

```bash
npm install
npm run demo
```

Open **http://localhost:3000**. `npm run demo` starts a local MongoDB (data kept in `.mongo-data/`, which is git-ignored), adds the starter recipes, and runs the API on port 5050 and the frontend on port 3000. The first run downloads MongoDB, which can take a minute. Stop it with Ctrl+C. `PORT` and `WEB_PORT` change the two ports.

To start over with only the starter recipes, stop the demo and delete `.mongo-data/`.

### Starter recipes

`data/seedRecipes.js` holds 32 starter recipes so the map is not empty on day one: the 15 dishes in `recipe.json` (India, Nigeria, Nepal) plus 17 more from Mexico, Japan, Italy, Ethiopia, South Korea, Lebanon, Vietnam, Peru, the Philippines, Morocco, Brazil, China, Jamaica, Greece, Turkey, Poland and Venezuela. Each has a short cultural note, dietary tags that match its ingredients as written, and ingredient sourcing that assumes a typical US college town. They are credited to "axwrld starter set", which is not counted as a contributor.

`npm run seed` adds any starter recipe that is not in the database yet (matched by name and country). Running it again adds nothing, and it never changes a recipe someone already saved.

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

- `GET /recipes` lists recipes, newest first, at most 1000 (the page says so when the cap is reached).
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
    "location": { "lat": 6.5244, "lng": 3.3792 }
  }
  ```
  Required: `name`, `country`, `prepTimeMinutes` (whole minutes, 1 to 10080), `ingredients` (1 to 50), `steps`, `location`. Optional: `servings` (1 to 100), `story`, `dietary`, `sharedBy`, `community`.

  - `sourcing` is `local`, `grocery` or `specialty`, and defaults to `grocery`. An ingredient may also be a plain string, which is saved as a grocery-store item. Names and notes are trimmed, and duplicate names are dropped case-insensitively (the first one wins).
  - `dietary` takes `vegetarian`, `vegan`, `gluten-free`, `dairy-free`, `nut-free`, `halal` and `kosher`. A vegan recipe is also saved as vegetarian and dairy-free, so the Vegetarian filter finds it.
  - Recipes saved by the earlier version, whose ingredients were plain strings, are returned in the same shape as new ones.

  These ingredient tags, with their sourcing and dietary data, are the input for the phase-2 AI Chef's substitutions.

### Tests and build

```bash
npm test        # API tests (against an in-memory MongoDB), shared-logic tests, and frontend tests
npm run build   # production build of the frontend into build/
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
