// Title-based recipe classification for grouping/sorting on "What can I make?".

export const RECIPE_CATEGORIES = [
  "Breakfast",
  "Lunch & dinner",
  "Side",
  "Snack",
  "Dressing & sauce",
  "Dessert & baking",
  "Drinks",
] as const;

export type RecipeCategory = typeof RECIPE_CATEGORIES[number];

const CATEGORY_RULES: [RecipeCategory, RegExp][] = [
  ["Breakfast", /\b(breakfast|pancakes?|waffles?|omelett?es?|frittatas?|scrambles?|french toast|granola|porridge|overnight oats?|chia pudding|shakshuka|huevos|quiches?|smoothies?|muffins?)\b/i],
  ["Dressing & sauce", /\b(dressings?|vinaigrettes?|sauces?|marinades?|dips?|salsas?|guacamole|hummus|pestos?|aiolis?|spreads?|chutneys?|relish|gravies?|glazes?|compotes?|tzatziki|mayonnaises?)\b/i],
  ["Dessert & baking", /\b(cakes?|cookies?|brownies?|pies?|tarts?|desserts?|puddings?|ice cream|sorbet|cupcakes?|scones?|banana bread|zucchini bread|focaccia|brioche|buns?|rolls?|croissants?|pastries?|fudge|truffles?|crumbles?|cobblers?|cheesecakes?|frosting|icing|biscotti|donuts?|doughnuts?|macarons?)\b/i],
  ["Snack", /\b(snacks?|trail mix|popcorn|chips?|crackers?|granola bars?|energy (balls?|bites?)|hummus|buffalo cauliflower|wings?)\b/i],
  ["Side", /\b(sides?( dish)?|slaws?|coleslaw|mashed potatoes?|rice pilaf|roasted (potatoes?|vegetables?|carrots?|brussels?))\b/i],
  ["Drinks", /\b(cocktails?|mocktails?|lemonade|iced tea|lattes?|eggnog|mulled wine|margaritas?|punch)\b/i],
];

export function getRecipeCategory(title: string): RecipeCategory {
  return CATEGORY_RULES.find(([, pattern]) => pattern.test(title))?.[0] ?? "Lunch & dinner";
}

export function recipeCategorySlug(category: RecipeCategory): string {
  return category.toLowerCase().replace(/\s*&\s*/g, "-").replace(/\s+/g, "-");
}

export function recipeCategoryFromSlug(slug: string): RecipeCategory | null {
  return RECIPE_CATEGORIES.find((c) => recipeCategorySlug(c) === slug) ?? null;
}
