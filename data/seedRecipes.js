// Starter recipes so the map is not empty on a fresh install. The first fifteen
// come from recipe.json (the AI Chef's data); the rest add more of the world.
// Each is tagged to a place on the UNT campus (see UNT_HOMES below).
// `npm run seed` adds any of these that are not in the database yet.
//
// Sourcing assumes a typical US college town:
//   local     farmers market, campus garden, or easy to grow
//   grocery   any regular supermarket
//   specialty international market, or order it online

import { STARTER_SET as STARTER } from "../shared/recipeOptions.js";

const local = (name, note = "") => ({ name, sourcing: "local", note });
const grocery = (name, note = "") => ({ name, sourcing: "grocery", note });
const specialty = (name, note = "") => ({ name, sourcing: "specialty", note });

const SOUTH_ASIAN = "South Asian grocery, or online";
const AFRICAN = "African or Caribbean market, or online";
const EAST_ASIAN = "Asian grocery, or online";
const LATIN = "Latin market, or online";

// Starter recipes live where students cook and eat on campus: the residence halls,
// which have community kitchens, and the University Union. They are spread across
// these in turn, so every hall has something to discover on day one.
const UNT_HOMES = [
  "way/518915908", // University Union
  "way/256787473", // Crumley Hall
  "way/256787474", // Bruce Hall
  "way/256782041", // Clark Hall
  "way/260409852", // Honors Hall
  "way/696277942", // Joe Greene Hall
  "way/256782043", // Kerr Hall
  "way/260963199", // Legends Hall
  "way/256782040", // Maple Hall
  "way/260225246", // Marquis Hall
  "way/256787475", // McConnell Hall
  "way/424945118", // Rawlins Hall
  "way/260225245", // Terrill Hall
  "way/197104948", // Traditions Hall
  "way/260963201", // West Hall
  "way/260963198", // Santa Fe Square
];

let count = 0;
const recipe = (fields) => ({
  servings: 4,
  sharedBy: STARTER,
  community: "",
  campus: "unt",
  placeId: UNT_HOMES[count++ % UNT_HOMES.length],
  ...fields,
});

export const seedRecipes = [
  recipe({
    name: "Hyderabadi Chicken Biryani",
    country: "India",
    prepTimeMinutes: 90,
    servings: 6,
    dietary: ["gluten-free", "nut-free"],
    ingredients: [
      grocery("Basmati rice"),
      grocery("Chicken thighs"),
      grocery("Plain yogurt"),
      local("Onions"),
      local("Garlic"),
      grocery("Fresh ginger"),
      local("Mint and cilantro"),
      grocery("Whole spices (cardamom, cloves, cinnamon)"),
      specialty("Saffron", SOUTH_ASIAN),
    ],
    steps: [
      "Marinate the chicken in yogurt, garlic, ginger and ground spices for at least an hour.",
      "Slice the onions thinly and fry until deep brown; keep half for the garnish.",
      "Parboil the rice with cardamom, cloves and cinnamon until it is about two-thirds cooked, then drain.",
      "Cook the chicken until it is partly done, then layer the rice on top with fried onions, herbs and saffron soaked in warm milk or water.",
      "Seal the pot and cook on the lowest heat for 25–30 minutes so it steams (dum). Serve with raita.",
    ].join("\n"),
    story:
      "Biryani is closely tied to the royal kitchens of Hyderabad and Lucknow, and almost every region of South Asia has its own version. Finishing partly cooked meat and rice together in a sealed pot over low heat, called dum, is what gives it its depth.",
  }),
  recipe({
    name: "Masala Dosa",
    country: "India",
    prepTimeMinutes: 480,
    dietary: ["vegan", "gluten-free"],
    ingredients: [
      grocery("Rice"),
      specialty("Urad dal (split black lentils)", SOUTH_ASIAN),
      local("Potatoes"),
      local("Onions"),
      specialty("Mustard seeds", SOUTH_ASIAN),
      grocery("Turmeric"),
      grocery("Coconut", "Frozen grated coconut works for the chutney"),
    ],
    steps: [
      "Soak the rice and urad dal separately for 4–6 hours, grind to a smooth batter, and leave it to ferment overnight.",
      "Boil the potatoes. Fry mustard seeds and onions in oil, add turmeric and the crumbled potatoes, and season.",
      "Spread a ladle of batter thinly on a hot griddle, drizzle with oil, and cook until crisp.",
      "Fill with the potato masala, fold, and serve with coconut chutney and sambar.",
    ].join("\n"),
    story:
      "Dosa has been made in South India for centuries. The masala version, wrapped around spiced potatoes, became a staple of Udupi-style restaurants in Karnataka and spread from there across India and abroad.",
  }),
  recipe({
    name: "Butter Chicken",
    country: "India",
    prepTimeMinutes: 60,
    dietary: ["gluten-free", "nut-free"],
    ingredients: [
      grocery("Chicken"),
      grocery("Butter"),
      local("Tomatoes"),
      grocery("Heavy cream"),
      grocery("Plain yogurt"),
      grocery("Fresh ginger"),
      local("Garlic"),
      grocery("Garam masala"),
      specialty("Kasuri methi (dried fenugreek leaves)", SOUTH_ASIAN),
    ],
    steps: [
      "Marinate the chicken in yogurt, ginger, garlic and spices, then grill or pan-sear it.",
      "Cook the tomatoes down with butter, ginger and garlic, then blend until smooth.",
      "Simmer the chicken in the sauce, then stir in garam masala, crushed kasuri methi and cream.",
      "Serve with naan or rice.",
    ].join("\n"),
    story:
      "Butter chicken is usually traced to Delhi's Moti Mahal restaurant in the years after 1947, where cooks simmered tandoori chicken in a buttery tomato gravy.",
  }),
  recipe({
    name: "Paneer Tikka",
    country: "India",
    prepTimeMinutes: 30,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      specialty("Paneer", "South Asian grocery; some supermarkets stock it"),
      grocery("Plain yogurt"),
      local("Onions"),
      local("Bell peppers"),
      grocery("Chili powder, cumin and garam masala"),
      grocery("Lemon"),
    ],
    steps: [
      "Cut the paneer, onion and peppers into large cubes.",
      "Coat everything in yogurt mixed with the spices and lemon juice; rest for 20 minutes.",
      "Thread onto skewers and grill or bake at a high heat until charred at the edges.",
      "Serve with green chutney.",
    ].join("\n"),
    story:
      "A vegetarian take on the tandoor cooking of Punjab. Paneer is a fresh cheese that holds its shape in heat, so it chars on skewers the way chicken tikka does.",
  }),
  recipe({
    name: "Chole Bhature",
    country: "India",
    prepTimeMinutes: 60,
    dietary: ["vegetarian", "nut-free"],
    ingredients: [
      grocery("Chickpeas", "Canned is fine"),
      local("Onions"),
      local("Tomatoes"),
      grocery("All-purpose flour"),
      grocery("Plain yogurt"),
      specialty("Chana masala spice mix", SOUTH_ASIAN),
    ],
    steps: [
      "Cook the onions until golden, add tomatoes and the spice mix, then simmer the chickpeas in the sauce.",
      "Knead the flour with yogurt, a little oil and salt into a soft dough; rest for an hour.",
      "Roll into rounds and deep-fry until they puff up.",
      "Serve the bhature hot with the chole, sliced onion and pickle.",
    ].join("\n"),
    story:
      "A Punjabi favourite and a classic weekend brunch in Delhi: spiced chickpea curry with large puffed fried bread.",
  }),
  recipe({
    name: "Jollof Rice",
    country: "Nigeria",
    prepTimeMinutes: 60,
    servings: 6,
    dietary: ["dairy-free", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Long-grain rice"),
      local("Tomatoes"),
      local("Red bell peppers"),
      local("Onions"),
      specialty("Scotch bonnet peppers", AFRICAN),
      grocery("Tomato paste"),
      grocery("Chicken (optional)"),
      grocery("Thyme, curry powder and bay leaves"),
    ],
    steps: [
      "Blend the tomatoes, peppers, onion and scotch bonnet into a smooth base.",
      "Fry the tomato paste in oil, add the blended base, and cook until it thickens and the oil rises.",
      "Add stock, thyme, curry powder and bay leaves, then stir in the washed rice.",
      "Cover tightly and cook on low heat until the rice is tender. A little smoky crust at the bottom is prized.",
    ].join("\n"),
    story:
      "Jollof is eaten across West Africa; its name comes from the old Wolof (Jolof) empire in what is now Senegal. Nigeria and Ghana have a long-running, good-natured rivalry over whose version is best.",
  }),
  recipe({
    name: "Egusi Soup",
    country: "Nigeria",
    prepTimeMinutes: 75,
    dietary: ["dairy-free", "gluten-free"],
    ingredients: [
      specialty("Ground egusi (melon seeds)", AFRICAN),
      local("Spinach or bitter leaf"),
      specialty("Red palm oil", AFRICAN),
      grocery("Beef, goat or fish"),
      local("Onions"),
      local("Tomatoes"),
      specialty("Ground crayfish", AFRICAN),
    ],
    steps: [
      "Boil the meat with onion and seasoning until tender; keep the stock.",
      "Heat the palm oil, fry the onion, then add the ground egusi and stir until it forms curds.",
      "Add the stock, tomatoes, crayfish and meat, and simmer for 20 minutes.",
      "Stir in the greens at the end. Serve with pounded yam, eba or rice.",
    ].join("\n"),
    story:
      "Egusi are the protein-rich seeds of a melon related to watermelon. Ground and simmered into a thick soup with leafy greens, they are eaten across West Africa, usually with a 'swallow' such as pounded yam.",
  }),
  recipe({
    name: "Suya",
    country: "Nigeria",
    prepTimeMinutes: 30,
    dietary: ["dairy-free"],
    ingredients: [
      grocery("Beef sirloin or chicken"),
      grocery("Roasted peanuts"),
      grocery("Cayenne and paprika"),
      grocery("Ground ginger and garlic powder"),
      local("Onions"),
      local("Tomatoes"),
    ],
    steps: [
      "Grind the peanuts finely and mix with the spices to make yaji.",
      "Slice the meat thinly, thread it onto skewers, and coat it in oil and yaji.",
      "Grill over high heat until charred at the edges.",
      "Dust with more yaji and serve with sliced onion and tomato.",
    ].join("\n"),
    story:
      "Suya is spiced grilled meat from the Hausa of northern Nigeria, sold by street-side grillers in the evening. Its spice mix, yaji, is built on ground peanuts and dried chili.",
  }),
  recipe({
    name: "Moi Moi",
    country: "Nigeria",
    prepTimeMinutes: 60,
    dietary: ["vegetarian", "dairy-free", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Dried black-eyed peas"),
      local("Onions"),
      local("Red bell peppers"),
      specialty("Red palm oil", AFRICAN),
      grocery("Eggs (optional)"),
    ],
    steps: [
      "Soak the beans and rub off their skins.",
      "Blend with onion, peppers and a little water into a smooth, thick batter; stir in palm oil and salt.",
      "Pour into greased ramekins or foil cups, adding a slice of boiled egg if you like.",
      "Steam for 45 minutes until set.",
    ].join("\n"),
    story:
      "A steamed bean pudding from Yoruba cooking and a fixture at parties and celebrations. It is traditionally steamed wrapped in leaves.",
  }),
  recipe({
    name: "Pounded Yam and Egusi",
    country: "Nigeria",
    prepTimeMinutes: 75,
    dietary: ["dairy-free", "gluten-free"],
    ingredients: [
      specialty("African yam, or pounded-yam flour", AFRICAN),
      specialty("Ground egusi (melon seeds)", AFRICAN),
      specialty("Red palm oil", AFRICAN),
      local("Spinach"),
      grocery("Beef or goat"),
    ],
    steps: [
      "Peel, cube and boil the yam until soft.",
      "Pound it in a mortar (or beat it in a stand mixer) until smooth and stretchy. With yam flour, stir it into boiling water instead.",
      "Make the egusi soup with the meat and spinach as in the Egusi Soup recipe.",
      "Serve the yam in smooth balls alongside the soup.",
    ].join("\n"),
    story:
      "Pounded yam (iyan) is beaten in a mortar until it is smooth and stretchy. It is eaten by hand: pinch off a piece and dip it into the soup.",
  }),
  recipe({
    name: "Chicken Momo",
    country: "Nepal",
    prepTimeMinutes: 60,
    dietary: ["dairy-free", "nut-free"],
    ingredients: [
      grocery("All-purpose flour"),
      grocery("Ground chicken"),
      local("Onions"),
      local("Cilantro"),
      grocery("Fresh ginger and garlic"),
      local("Tomatoes", "For the dipping achar"),
      specialty("Timur (Sichuan pepper)", SOUTH_ASIAN),
    ],
    steps: [
      "Mix flour and water into a firm dough; rest for 30 minutes.",
      "Mix the chicken with chopped onion, cilantro, ginger, garlic and salt.",
      "Roll small thin wrappers, fill each one, and pleat it closed.",
      "Steam for 10–12 minutes. Serve with tomato achar blended with roasted tomato, garlic, chili and timur.",
    ].join("\n"),
    story:
      "Momo came to Nepal through trade with Tibet and were adopted by Kathmandu's Newar community. Today they are the country's favourite snack, served with a spicy tomato achar.",
  }),
  recipe({
    name: "Dal Bhat",
    country: "Nepal",
    prepTimeMinutes: 60,
    dietary: ["vegan", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Yellow lentils"),
      grocery("Rice"),
      grocery("Turmeric and cumin"),
      local("Seasonal vegetables (greens, potato, cauliflower)"),
      local("Garlic"),
      grocery("Fresh ginger"),
    ],
    steps: [
      "Simmer the lentils with turmeric until soft.",
      "Fry cumin seeds, garlic and ginger in oil and pour this tempering over the dal.",
      "Cook the rice.",
      "Make a simple vegetable curry and serve everything together with pickle.",
    ].join("\n"),
    story:
      "Lentil soup with rice, vegetable curry and pickle is what many Nepali families eat twice a day. 'Dal bhat power, 24 hour' is a saying among trekkers and porters.",
  }),
  recipe({
    name: "Thukpa",
    country: "Nepal",
    prepTimeMinutes: 45,
    dietary: ["dairy-free", "nut-free"],
    ingredients: [
      grocery("Wheat noodles"),
      grocery("Chicken, or vegetables"),
      grocery("Chicken or vegetable broth"),
      local("Green onions"),
      local("Tomatoes"),
      grocery("Fresh ginger and garlic"),
    ],
    steps: [
      "Fry the garlic, ginger and tomato, then add the broth and bring it to a simmer.",
      "Add the chicken or vegetables and cook until done.",
      "Cook the noodles separately and divide them between bowls.",
      "Ladle the soup over the noodles and finish with green onions.",
    ].join("\n"),
    story:
      "A Tibetan noodle soup eaten throughout the Himalaya, especially welcome in the cold high-mountain regions.",
  }),
  recipe({
    name: "Sel Roti",
    country: "Nepal",
    prepTimeMinutes: 60,
    servings: 8,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Rice", "Soaked and ground, or use rice flour"),
      grocery("Sugar"),
      grocery("Ghee", "In most supermarkets, near the butter or oils"),
      grocery("Milk"),
    ],
    steps: [
      "Soak the rice overnight and grind it with sugar, ghee and milk into a thick, pourable batter.",
      "Rest the batter for an hour.",
      "Pour it into hot oil in a ring shape and fry until golden on both sides.",
    ].join("\n"),
    story:
      "A ring-shaped, slightly sweet rice bread made at home for Tihar and Dashain, Nepal's biggest festivals, and shared with family and neighbours.",
  }),
  recipe({
    name: "Gundruk",
    country: "Nepal",
    prepTimeMinutes: 10080,
    dietary: ["vegan", "gluten-free", "nut-free"],
    ingredients: [local("Mustard greens"), grocery("Salt")],
    steps: [
      "Wilt the mustard greens in the sun for a day.",
      "Pound or bruise them, pack tightly into a jar with salt, and leave to ferment for about a week.",
      "Dry the fermented greens in the sun until crisp.",
      "Use in a sour soup or a pickle.",
    ].join("\n"),
    story:
      "Fermented and sun-dried leafy greens, a way to keep the harvest that is central to Nepali food. It is often cooked into a sour soup.",
  }),

  // More of the world.
  recipe({
    name: "Chilaquiles Rojos",
    country: "Mexico",
    prepTimeMinutes: 30,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Corn tortillas"),
      local("Tomatoes"),
      specialty("Dried guajillo chiles", LATIN),
      local("Onions"),
      local("Garlic"),
      grocery("Queso fresco"),
      grocery("Mexican crema or sour cream"),
      local("Cilantro"),
    ],
    steps: [
      "Cut the tortillas into wedges and fry or bake until crisp.",
      "Toast and soak the chiles, then blend with tomato, onion and garlic; simmer into a sauce.",
      "Toss the chips in the hot sauce just before serving so they stay slightly crisp.",
      "Top with crumbled queso fresco, crema, onion and cilantro, and a fried egg if you like.",
    ].join("\n"),
    story:
      "A Mexican breakfast built to use up yesterday's tortillas. The name comes from the Nahuatl for chiles and greens.",
  }),
  recipe({
    name: "Miso Soup with Tofu",
    country: "Japan",
    prepTimeMinutes: 20,
    dietary: ["vegan", "nut-free"],
    ingredients: [
      grocery("White or red miso"),
      grocery("Firm tofu"),
      specialty("Kombu (dried kelp)", EAST_ASIAN),
      specialty("Dried wakame seaweed", EAST_ASIAN),
      local("Green onions"),
    ],
    steps: [
      "Soak the kombu in cold water for 30 minutes, then heat it gently and remove it before boiling to make dashi.",
      "Add the cubed tofu and wakame and warm through.",
      "Take the pot off the heat and whisk in the miso; do not let it boil.",
      "Serve with sliced green onions.",
    ].join("\n"),
    story:
      "Miso soup is part of the everyday Japanese meal of rice, soup and side dishes. Kombu dashi keeps this version plant-based; many households use bonito flakes instead.",
  }),
  recipe({
    name: "Pasta e Fagioli",
    country: "Italy",
    prepTimeMinutes: 45,
    dietary: ["vegan", "nut-free"],
    ingredients: [
      grocery("Small pasta (ditalini)"),
      grocery("Cannellini or borlotti beans"),
      local("Onions, carrot and celery"),
      local("Garlic"),
      local("Tomatoes"),
      local("Rosemary"),
      grocery("Olive oil"),
    ],
    steps: [
      "Cook the onion, carrot and celery slowly in olive oil, then add garlic and rosemary.",
      "Add tomatoes, beans and water and simmer for 15 minutes; mash some of the beans to thicken it.",
      "Add the pasta and cook it in the soup until tender.",
      "Serve with a drizzle of olive oil.",
    ].join("\n"),
    story:
      "A cucina povera dish (cooking of the poor), found all over Italy. Neapolitans cook it thick enough to stand a spoon in.",
  }),
  recipe({
    name: "Misir Wot",
    country: "Ethiopia",
    prepTimeMinutes: 50,
    dietary: ["vegan", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Red lentils"),
      local("Red onions"),
      local("Garlic"),
      grocery("Fresh ginger"),
      grocery("Tomato paste"),
      specialty("Berbere spice blend", "East African market, or online"),
    ],
    steps: [
      "Cook finely chopped onions in a dry pot until soft, then add oil.",
      "Add garlic, ginger, berbere and tomato paste, and fry until fragrant.",
      "Add the lentils and water and simmer, stirring, until thick and soft.",
      "Serve on injera.",
    ].join("\n"),
    story:
      "Spiced red lentil stew. Ethiopian Orthodox Christians keep many fasting days without animal products, which is why Ethiopian cooking has so many rich vegan dishes.",
  }),
  recipe({
    name: "Kimchi Jjigae",
    country: "South Korea",
    prepTimeMinutes: 35,
    dietary: ["dairy-free", "nut-free"],
    ingredients: [
      specialty("Well-fermented kimchi", "Asian grocery; some supermarkets stock it"),
      grocery("Pork belly or shoulder"),
      grocery("Firm tofu"),
      specialty("Gochugaru (Korean chili flakes)", EAST_ASIAN),
      local("Green onions"),
      local("Garlic"),
    ],
    steps: [
      "Fry the pork until it renders its fat, then add the chopped kimchi and fry for a few minutes.",
      "Add garlic, gochugaru, a splash of kimchi juice and water, and simmer for 20 minutes.",
      "Add sliced tofu and cook for 5 minutes more.",
      "Top with green onions and serve bubbling with rice.",
    ].join("\n"),
    story:
      "The classic way to use kimchi that has grown sour with age. It is everyday home cooking in Korea, usually served in the pot it was cooked in.",
  }),
  recipe({
    name: "Tabbouleh",
    country: "Lebanon",
    prepTimeMinutes: 25,
    dietary: ["vegan", "nut-free"],
    ingredients: [
      local("Flat-leaf parsley"),
      local("Mint"),
      local("Tomatoes"),
      local("Green onions"),
      grocery("Fine bulgur"),
      grocery("Lemons"),
      grocery("Olive oil"),
    ],
    steps: [
      "Rinse the bulgur and soak it in lemon juice until soft.",
      "Chop the parsley, mint, tomatoes and green onions very finely.",
      "Mix everything with olive oil, salt and more lemon to taste.",
    ].join("\n"),
    story:
      "In Lebanon tabbouleh is a herb salad with a little bulgur, not the other way round. It is part of most mezze spreads.",
  }),
  recipe({
    name: "Phở Bò",
    country: "Vietnam",
    prepTimeMinutes: 240,
    servings: 6,
    dietary: ["dairy-free", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Beef bones and brisket"),
      grocery("Thin sirloin"),
      specialty("Flat rice noodles (bánh phở)", EAST_ASIAN),
      specialty("Fish sauce", "Asian grocery; many supermarkets stock it"),
      grocery("Star anise, cinnamon and cloves"),
      local("Onions"),
      grocery("Fresh ginger"),
      local("Thai basil, cilantro and limes"),
    ],
    steps: [
      "Char the onion and ginger, and toast the spices.",
      "Blanch the bones, then simmer them with the brisket, onion, ginger and spices for at least three hours.",
      "Season with fish sauce and salt, and strain.",
      "Put the noodles and thin raw sirloin in bowls and pour over the boiling broth. Serve with herbs and lime.",
    ].join("\n"),
    story:
      "Phở took shape in northern Vietnam in the early twentieth century and travelled south and then around the world. A Hanoi bowl is clear and simple; southern bowls come with a plate of fresh herbs.",
  }),
  recipe({
    name: "Ceviche",
    country: "Peru",
    prepTimeMinutes: 30,
    dietary: ["dairy-free", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Very fresh white fish (sea bass or halibut)"),
      grocery("Limes"),
      local("Red onions"),
      specialty("Ají limo or ají amarillo", LATIN),
      local("Cilantro"),
      local("Sweet potato"),
      local("Corn"),
    ],
    steps: [
      "Cut the fish into bite-size cubes and season with salt.",
      "Add freshly squeezed lime juice, sliced chili and thinly sliced red onion, and toss.",
      "Leave for only a few minutes, until the outside of the fish turns opaque.",
      "Finish with cilantro and serve right away with boiled sweet potato and corn.",
    ].join("\n"),
    story:
      "Peru's best-known dish. The citrus marinade left in the bowl is called leche de tigre (tiger's milk) and is often drunk on its own.",
  }),
  recipe({
    name: "Chicken Adobo",
    country: "Philippines",
    prepTimeMinutes: 50,
    dietary: ["dairy-free", "nut-free"],
    ingredients: [
      grocery("Chicken thighs"),
      grocery("Soy sauce"),
      specialty("Cane vinegar", "Filipino or Asian grocery; white vinegar works"),
      local("Garlic"),
      grocery("Bay leaves"),
      grocery("Whole black peppercorns"),
    ],
    steps: [
      "Put the chicken in a pot with soy sauce, vinegar, crushed garlic, bay leaves and peppercorns.",
      "Bring to a boil without stirring, then simmer, covered, for 30 minutes.",
      "Take out the chicken and brown it in a hot pan.",
      "Reduce the sauce, pour it back over the chicken, and serve with rice.",
    ].join("\n"),
    story:
      "Adobo is a way of cooking in vinegar that keeps food well in a hot climate. Nearly every Filipino family has its own version.",
  }),
  recipe({
    name: "Vegetable Harira",
    country: "Morocco",
    prepTimeMinutes: 60,
    servings: 6,
    dietary: ["vegan", "nut-free"],
    ingredients: [
      grocery("Brown or green lentils"),
      grocery("Chickpeas"),
      local("Tomatoes"),
      local("Celery"),
      local("Onions"),
      local("Cilantro and parsley"),
      grocery("All-purpose flour", "To thicken"),
      grocery("Ginger, turmeric, cinnamon and paprika"),
    ],
    steps: [
      "Cook the onion and celery with the spices, then add the tomatoes, lentils and chickpeas with water.",
      "Simmer for 40 minutes until the lentils are soft.",
      "Whisk the flour with water and stir it in to thicken the soup.",
      "Add the chopped herbs and serve with lemon and dates.",
    ].join("\n"),
    story:
      "Harira is the soup many Moroccan families break the Ramadan fast with, often served with dates. Many families add lamb; this version keeps it vegetable-only.",
  }),
  recipe({
    name: "Pão de Queijo",
    country: "Brazil",
    prepTimeMinutes: 40,
    servings: 6,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      specialty("Tapioca starch (polvilho)", "Latin or Asian grocery, or online"),
      grocery("Milk"),
      grocery("Eggs"),
      grocery("Firm or semi-hard cheese", "Queijo Minas meia-cura if you can find it; check the label for vegetarian rennet"),
      grocery("Vegetable oil"),
    ],
    steps: [
      "Bring the milk, oil and salt to a boil and pour it over the tapioca starch; stir until it forms a sticky dough.",
      "Once it has cooled a little, beat in the eggs and then the cheese.",
      "Roll into small balls with oiled hands.",
      "Bake at 200 °C (400 °F) for 20–25 minutes until puffed and golden.",
    ].join("\n"),
    story:
      "Cheese bread from Minas Gerais, made with tapioca starch rather than wheat flour, which gives it its chewy centre. It is eaten at breakfast and with afternoon coffee.",
  }),
  recipe({
    name: "Mapo Tofu",
    country: "China",
    prepTimeMinutes: 25,
    dietary: ["dairy-free", "nut-free"],
    ingredients: [
      grocery("Soft tofu"),
      grocery("Ground pork or beef"),
      specialty("Doubanjiang (chili bean paste)", EAST_ASIAN),
      specialty("Sichuan peppercorns", EAST_ASIAN),
      local("Garlic"),
      grocery("Fresh ginger"),
      local("Green onions"),
    ],
    steps: [
      "Cube the tofu and soak it in hot salted water while you start the sauce.",
      "Brown the meat, then fry the doubanjiang, garlic and ginger in the oil until it turns red.",
      "Add stock and the drained tofu and simmer gently; thicken with a little cornstarch slurry.",
      "Finish with ground toasted Sichuan peppercorns and green onions. Serve with rice.",
    ].join("\n"),
    story:
      "A Sichuan classic from Chengdu that shows off the region's 'numbing and spicy' (málà) flavour. A meat-free version with mushrooms is common too.",
  }),
  recipe({
    name: "Rice and Peas",
    country: "Jamaica",
    prepTimeMinutes: 45,
    servings: 6,
    dietary: ["vegan", "gluten-free"],
    ingredients: [
      grocery("Long-grain rice"),
      grocery("Red kidney beans"),
      grocery("Coconut milk"),
      local("Thyme"),
      local("Green onions"),
      grocery("Whole allspice (pimento)"),
      specialty("Scotch bonnet pepper", "Caribbean market; some supermarkets stock it"),
    ],
    steps: [
      "Simmer the beans with coconut milk, thyme, green onions, allspice and garlic.",
      "Add the rice and enough water to cover it, and lay the whole scotch bonnet on top without bursting it.",
      "Cover and cook on low heat until the rice is tender.",
      "Remove the pepper and herbs and fluff the rice.",
    ].join("\n"),
    story:
      "The Sunday-dinner staple of Jamaica. The 'peas' are kidney beans; the coconut milk and the whole scotch bonnet give flavour without too much heat.",
  }),
  recipe({
    name: "Spanakopita",
    country: "Greece",
    prepTimeMinutes: 75,
    servings: 8,
    dietary: ["vegetarian", "nut-free"],
    ingredients: [
      local("Spinach"),
      grocery("Feta cheese"),
      grocery("Phyllo pastry"),
      local("Green onions"),
      local("Dill"),
      grocery("Eggs"),
      grocery("Olive oil"),
    ],
    steps: [
      "Wilt the spinach, squeeze it dry, and mix with crumbled feta, chopped green onions, dill and egg.",
      "Layer half the phyllo sheets in an oiled pan, brushing each one with olive oil.",
      "Spread over the filling and top with the rest of the phyllo, oiling each sheet.",
      "Score the top and bake at 180 °C (350 °F) for 45 minutes until golden.",
    ].join("\n"),
    story:
      "A spinach and feta pie made across Greece, both as a full tray and as small hand pies. During Lent many families make a cheese-free version.",
  }),
  recipe({
    name: "Menemen",
    country: "Turkey",
    prepTimeMinutes: 20,
    servings: 2,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      grocery("Eggs"),
      local("Tomatoes"),
      local("Green peppers"),
      grocery("Olive oil"),
      specialty("Pul biber (Aleppo pepper)", "Middle Eastern market, or online"),
    ],
    steps: [
      "Soften the chopped peppers in olive oil.",
      "Add grated tomatoes and cook until most of the liquid is gone.",
      "Stir in the eggs gently until just set.",
      "Season with pul biber and salt and serve straight from the pan with bread.",
    ].join("\n"),
    story:
      "Turkish scrambled eggs with tomatoes and peppers, a breakfast staple. Whether to add onions is a long-running friendly debate.",
  }),
  recipe({
    name: "Pierogi Ruskie",
    country: "Poland",
    prepTimeMinutes: 90,
    servings: 6,
    dietary: ["vegetarian", "nut-free"],
    ingredients: [
      grocery("All-purpose flour"),
      local("Potatoes"),
      specialty("Twaróg (farmer's cheese)", "Eastern European deli; ricotta works"),
      local("Onions"),
      grocery("Butter"),
      grocery("Sour cream"),
    ],
    steps: [
      "Make a soft dough with flour, warm water, a little oil and salt; rest for 30 minutes.",
      "Mash the boiled potatoes with the cheese and onion fried in butter; season well with pepper.",
      "Roll the dough thinly, cut circles, fill them, and pinch the edges shut.",
      "Boil until they float, then serve with more fried onion and sour cream.",
    ].join("\n"),
    story:
      "Potato and cheese dumplings, the most popular kind in Poland. Despite the name, 'ruskie' refers to historic Ruthenia, not Russia.",
  }),
  recipe({
    name: "Arepas con Queso",
    country: "Venezuela",
    prepTimeMinutes: 30,
    dietary: ["vegetarian", "gluten-free", "nut-free"],
    ingredients: [
      specialty("Pre-cooked white cornmeal (masarepa)", "Latin market; many supermarkets stock it"),
      grocery("Salt"),
      grocery("Queso blanco or mozzarella"),
      grocery("Butter"),
    ],
    steps: [
      "Mix the masarepa with warm salted water and knead into a soft dough; rest for 5 minutes.",
      "Shape into patties about 1.5 cm thick.",
      "Cook on a lightly oiled griddle for 5–7 minutes per side until a crust forms.",
      "Split open and fill with butter and cheese.",
    ].join("\n"),
    story:
      "Corn cakes eaten every day in Venezuela and Colombia, at any meal. The filling options are endless, from cheese to black beans and shredded beef.",
  }),
];
