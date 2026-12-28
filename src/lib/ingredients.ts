// Normalization and matching for pantry-vs-recipe ingredient comparison.

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", deg: "°", frac12: "½", frac14: "¼", frac34: "¾",
  eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", uuml: "ü", ouml: "ö", auml: "ä",
};

// Some sites HTML-encode strings inside their JSON-LD (e.g. "&#8211;" for en-dash).
export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, entity) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isNaN(code) ? m : String.fromCodePoint(code);
    }
    return NAMED_ENTITIES[entity] ?? m;
  });
}

const DESCRIPTORS = new Set([
  "fresh", "chopped", "diced", "minced", "sliced", "peeled", "grated",
  "dried", "canned", "frozen", "large", "small", "medium", "whole",
  "ground", "crushed", "optional", "raw", "cooked", "ripe", "organic",
  "finely", "roughly", "thinly", "thickly", "boneless", "skinless",
  "plain", "unsweetened", "pure",
  // units that can leak into the name
  "tbsp", "tbs", "tablespoon", "tablespoons", "tsp", "teaspoon", "teaspoons",
  "cup", "cups", "c", "oz", "ounce", "ounces", "lb", "lbs", "pound", "pounds",
  "g", "gram", "grams", "kg", "ml", "l", "liter", "liters", "pinch",
  "can", "cans", "package", "packages", "bunch", "sprig", "sprigs",
  "stalk", "stalks", "handful", "clove", "cloves", "slice", "slices",
  "seeded", "juice", "of", "and", "drained", "rinsed", "washed", "to", "dry",
  "leaf", "leaves", "dollop", "dash", "knob", "pat",
]);

const SYNONYMS: Record<string, string> = {
  scallion: "green onion",
  scallions: "green onion",
  cilantro: "coriander",
  "coriander leaves": "coriander",
  aubergine: "eggplant",
  courgette: "zucchini",
  "chick peas": "chickpeas",
  garbanzo: "chickpeas",
  "garbanzo beans": "chickpeas",
  "white kidney beans": "white beans",
  "white kidney bean": "white beans",
  "cannellini beans": "white beans",
  "cannellini bean": "white beans",
  cannellini: "white beans",
  capsicum: "bell pepper",
  rocket: "arugula",
  "confectioners sugar": "powdered sugar",
  "icing sugar": "powdered sugar",
  "caster sugar": "superfine sugar",
  "plain flour": "all purpose flour",
  "all-purpose flour": "all purpose flour",
  "double cream": "heavy cream",
  prawn: "shrimp",
  prawns: "shrimp",
  "coconut yogurt": "plant-based yogurt",
  "soy yogurt": "plant-based yogurt",
  "almond yogurt": "plant-based yogurt",
  "oat yogurt": "plant-based yogurt",
  "cashew yogurt": "plant-based yogurt",
  tamari: "soy sauce",
  "chili crisp": "chili oil",
  "chilli crisp": "chili oil",
  "chili crunch": "chili oil",
  "chilli crunch": "chili oil",
  "chile crisp": "chili oil",
  "chilli oil": "chili oil",
  "chile oil": "chili oil",
  // neutral cooking oils are interchangeable
  canola: "neutral oil",
  "canola oil": "neutral oil",
  "vegetable oil": "neutral oil",
  "avocado oil": "neutral oil",
  "grapeseed oil": "neutral oil",
  grapeseed: "neutral oil",
  "sunflower oil": "neutral oil",
  "corn oil": "neutral oil",
  "spring onion": "green onion",
  "spring onions": "green onion",
  "purple onion": "red onion",
  "purple cabbage": "red cabbage",
  "smokey paprika": "smoked paprika",
  "smoky paprika": "smoked paprika",
  "sambal oelek": "chili paste",
  "sambal olek": "chili paste",
  sambal: "chili paste",
  "chilli paste": "chili paste",
  "sweet onion": "yellow onion",
  // herb blends / "seasoning" are interchangeable for coverage
  "italian seasoning": "herb",
  "herbes de provence": "herb",
  "herb seasoning": "herb",
  "mixed herbs": "herb",
  "mixed herb": "herb",
  "dried herbs": "herb",
  "dried herb": "herb",
  seasoning: "herb",
  // pasta shapes are interchangeable for coverage
  spaghetti: "pasta",
  linguine: "pasta",
  fettuccine: "pasta",
  penne: "pasta",
  rigatoni: "pasta",
  fusilli: "pasta",
  farfalle: "pasta",
  macaroni: "pasta",
  rotini: "pasta",
  ziti: "pasta",
  bucatini: "pasta",
  tagliatelle: "pasta",
  capellini: "pasta",
  "angel hair": "pasta",
  lasagna: "pasta",
  orzo: "pasta",
  // liquid sweeteners are interchangeable
  maple: "liquid sweetener",
  "maple syrup": "liquid sweetener",
  honey: "liquid sweetener",
  agave: "liquid sweetener",
  "agave nectar": "liquid sweetener",
  "agave syrup": "liquid sweetener",
  "corn syrup": "liquid sweetener",
  "golden syrup": "liquid sweetener",
  "brown rice syrup": "liquid sweetener",
  "date syrup": "liquid sweetener",
  molasses: "liquid sweetener",
  molass: "liquid sweetener", // singularize("molasses") -> "molass"
};

function singularize(word: string): string {
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  // tomatoes -> tomato, peaches -> peach, but limes -> lime via the -s rule
  if (/(ches|shes|sses|xes|zes|oes)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word) && word.length > 3) {
    return word.slice(0, -1);
  }
  return word;
}

export function normalizeIngredient(raw: string): string {
  let text = decodeEntities(raw.toLowerCase().trim());
  // fold accents: jalapeño -> jalapeno, crème fraîche -> creme fraiche
  text = text.normalize("NFD").replace(/[̀-ͯ]/g, "");
  // common misspellings / alt spellings
  text = text.replace(/\byogourt\b/g, "yogurt").replace(/\byoghurt\b/g, "yogurt");
  text = text.replace(/\btumeric\b/g, "turmeric");
  // stock and broth are interchangeable in recipes
  text = text.replace(/\bstock\b/g, "broth");
  // drop parenthetical notes ("(for cooking)", "(see notes)") but keep
  // "(or X)" alternations like "(or sugar)" or "(or maple syrup, agave, or brown
  // sugar)" — not sentence notes like "(or to taste. Take this up...)"
  let prev: string;
  do {
    prev = text;
    text = text.replace(/\([^()]*\)/g, (m) => {
      const inner = m.slice(1, -1);
      return /\bor\b/.test(inner) && inner.length <= 50 && !/[.!?]/.test(inner)
        ? m
        : " ";
    });
  } while (text !== prev);
  // "/" between words is an alternation: "tomato puree / paste"
  text = text.replace(/(?<=[a-z])\s*\/\s*(?=[a-z])/g, " or ");
  // trailing periods on abbreviations: "lb." -> "lb" (not decimals like "1.5")
  text = text.replace(/(?<=[a-z])\./g, " ");
  // comma-separated lists ending in "or X" are alternations: "sugar, honey, or agave"
  if (/\bor\b/.test(text)) {
    text = text.replace(/,/g, " or ").replace(/\b(?:or\s+){2,}/g, "or ");
  }
  // drop leading quantities/units if they leaked into the name
  text = text.replace(/^[\d\s/.,½¼¾⅓⅔⅛⅜⅝⅞\-–—]+/, "").trim();
  const words = text
    .replace(/[,;()]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !DESCRIPTORS.has(w) && !/^-?[\d/.,]+$/.test(w));
  const singular = words.map(singularize);
  // Try the longest leading phrase that has a synonym ("cilantro sprig" -> "coriander sprig")
  for (let i = singular.length; i > 0; i--) {
    const head = SYNONYMS[singular.slice(0, i).join(" ")];
    if (head) return [head, ...singular.slice(i)].join(" ");
  }
  return singular.join(" ");
}

export function normalizePantryItem(raw: string): string {
  const normalized = normalizeIngredient(raw);
  return SYNONYMS[normalized] ?? normalized;
}

// Match if either name contains the other as a whole-ish phrase.
// "X or Y" alternations (e.g. "maple or sugar") match if any part does.
export function ingredientsMatch(a: string, b: string): boolean {
  for (const partA of a.split(/\s+or\s+/)) {
    for (const partB of b.split(/\s+or\s+/)) {
      if (partA === partB) return true;
      if (partA.length < 3 || partB.length < 3) continue;
      if (
        partA.includes(partB) ||
        partB.includes(partA) ||
        (SYNONYMS[partA] ?? partA) === (SYNONYMS[partB] ?? partB)
      ) return true;
    }
  }
  return false;
}

export interface CoverageResult {
  matched: string[];
  missing: string[];
  coverage: number; // 0-1
}

export function computeCoverage(
  recipeIngredients: string[],
  pantryItems: string[]
): CoverageResult {
  const pantry = pantryItems.map(normalizePantryItem).filter(Boolean);
  const matched: string[] = [];
  const missing: string[] = [];

  let total = 0;
  for (const raw of recipeIngredients) {
    // Skip lines that are entirely a parenthetical aside, e.g. "(this is where
    // the "spicy" comes in, so add to taste)" — notes, not ingredients.
    const trimmed = raw.trim();
    if (/^\(.*\)$/.test(trimmed)) continue;
    total++;
    const name = normalizeIngredient(trimmed);
    const hit = pantry.some((p) => ingredientsMatch(name, p));
    (hit ? matched : missing).push(raw);
  }

  return {
    matched,
    missing,
    coverage: total === 0 ? 0 : matched.length / total,
  };
}
