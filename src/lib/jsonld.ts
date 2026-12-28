import type { Ingredient, ParsedRecipe, Step } from "./types";
import { decodeEntities, normalizeIngredient } from "./ingredients";

// Parses Schema.org Recipe JSON-LD embedded in recipe pages.

function parseQuantityUnit(text: string): { quantity: number | null; unit: string | null; name: string } {
  // Normalize ranges/dashes: "1 – 2" -> "1-2" so the quantity regex can see it
  const cleaned = text.replace(/[–—]/g, "-").replace(/(\d)\s*-\s*(\d)/g, "$1-$2");
  const m = cleaned.match(
    /^([\d\s/.,½¼¾⅓⅔⅛⅜⅝⅞-]+)?\s*([a-zA-Z]+\.?)?\s+(.*)$/
  );
  if (!m) return { quantity: null, unit: null, name: cleaned };

  const qtyStr = (m[1] ?? "").trim();
  let quantity: number | null = null;
  if (qtyStr) {
    const unicodeFracs: Record<string, number> = {
      "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3,
      "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
    };
    let total = 0;
    for (const token of qtyStr.split(/\s+/)) {
      const range = token.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
      if (range) total += (parseFloat(range[1]) + parseFloat(range[2])) / 2;
      else if (unicodeFracs[token] != null) total += unicodeFracs[token];
      else if (token.includes("/")) {
        const [n, d] = token.split("/").map(Number);
        if (d) total += n / d;
      } else {
        const v = parseFloat(token);
        if (!Number.isNaN(v)) total += v;
      }
    }
    quantity = total || null;
  }

  const unit = m[2] ? m[2].replace(/\.$/, "") : null;
  const name = (m[3] ?? text).trim() || text;
  return { quantity, unit, name };
}

export function ingredientFromText(text: string): Ingredient {
  const { quantity, unit, name } = parseQuantityUnit(decodeEntities(text.trim()));
  return {
    name: normalizeIngredient(name),
    quantity,
    unit,
    originalText: text.trim(),
  };
}

interface JsonLdRecipe {
  name?: string;
  image?: string | string[] | { url?: string }[];
  recipeYield?: string | string[] | number;
  recipeIngredient?: string[];
  recipeInstructions?:
    | string
    | string[]
    | { "@type"?: string; text?: string; name?: string; itemListElement?: { text?: string }[] }[];
}

function extractSteps(instructions: JsonLdRecipe["recipeInstructions"]): Step[] {
  if (!instructions) return [];
  if (typeof instructions === "string") return [{ text: decodeEntities(instructions) }];
  const steps: Step[] = [];
  for (const item of instructions) {
    if (typeof item === "string") {
      steps.push({ text: decodeEntities(item) });
    } else if (item.text) {
      steps.push({ text: decodeEntities(item.text) });
    } else if (item.itemListElement) {
      for (const sub of item.itemListElement) {
        if (sub.text) steps.push({ text: decodeEntities(sub.text) });
      }
    } else if (item.name) {
      steps.push({ text: decodeEntities(item.name) });
    }
  }
  return steps;
}

function findRecipeNode(node: unknown): JsonLdRecipe | null {
  if (!node || typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;
  const type = obj["@type"];
  if (type === "Recipe" || (Array.isArray(type) && type.includes("Recipe"))) {
    return obj as JsonLdRecipe;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
  }
  if (Array.isArray(obj["@graph"])) {
    return findRecipeNode(obj["@graph"]);
  }
  return null;
}

export function parseRecipeJsonLd(html: string): ParsedRecipe | null {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const match of scripts) {
    try {
      const json = JSON.parse(match[1]);
      const recipe = findRecipeNode(json);
      if (!recipe || !recipe.recipeIngredient?.length) continue;

      const image = recipe.image;
      const imageUrl = Array.isArray(image)
        ? typeof image[0] === "string"
          ? image[0]
          : image[0]?.url ?? null
        : typeof image === "string"
          ? image
          : null;

      const steps = extractSteps(recipe.recipeInstructions);
      if (!steps.length) continue;

      return {
        title: decodeEntities(recipe.name ?? "Untitled recipe"),
        image: imageUrl,
        servings: recipe.recipeYield
          ? decodeEntities(
              Array.isArray(recipe.recipeYield)
                ? String(recipe.recipeYield[0])
                : String(recipe.recipeYield)
            )
          : null,
        ingredients: recipe.recipeIngredient.map(ingredientFromText),
        steps,
      };
    } catch {
      continue;
    }
  }
  return null;
}
