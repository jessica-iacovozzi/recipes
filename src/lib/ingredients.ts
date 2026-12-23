// Normalization and matching for pantry-vs-recipe ingredient comparison.

const DESCRIPTORS = new Set([
  "fresh", "chopped", "diced", "minced", "sliced", "peeled", "grated",
  "dried", "canned", "frozen", "large", "small", "medium", "whole",
  "ground", "crushed", "optional", "raw", "cooked", "ripe", "organic",
  "finely", "roughly", "thinly", "thickly", "boneless", "skinless",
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
};

function singularize(word: string): string {
  if (word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.endsWith("es") && !/(ss|us)$/.test(word.slice(0, -2))) {
    // tomatoes -> tomato, but not "hummus" etc.
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !word.endsWith("ss") && word.length > 3) {
    return word.slice(0, -1);
  }
  return word;
}

export function normalizeIngredient(raw: string): string {
  let text = raw.toLowerCase().trim();
  // drop leading quantities/units if they leaked into the name
  text = text.replace(/^[\d\s/.,½¼¾⅓⅔⅛⅜⅝⅞-]+/, "").trim();
  const words = text
    .replace(/[,;()]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !DESCRIPTORS.has(w));
  const singular = words.map(singularize).join(" ");
  return SYNONYMS[singular] ?? singular;
}

export function normalizePantryItem(raw: string): string {
  const normalized = normalizeIngredient(raw);
  return SYNONYMS[normalized] ?? normalized;
}

// Match if either name contains the other as a whole-ish phrase
export function ingredientsMatch(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  return (
    a.includes(b) ||
    b.includes(a) ||
    (SYNONYMS[a] ?? a) === (SYNONYMS[b] ?? b)
  );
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

  for (const raw of recipeIngredients) {
    const name = normalizeIngredient(raw);
    const hit = pantry.some((p) => ingredientsMatch(name, p));
    (hit ? matched : missing).push(raw);
  }

  const total = recipeIngredients.length;
  return {
    matched,
    missing,
    coverage: total === 0 ? 0 : matched.length / total,
  };
}
