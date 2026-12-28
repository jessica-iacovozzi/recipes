import { normalizePantryItem } from "@/lib/ingredients";

export const PANTRY_CATEGORIES = [
  "Pantry", "Seasoning", "Meat & seafood", "Grains", "Produce", "Dairy & eggs", "Beans, nuts & plant proteins",
] as const;

export type PantryCategory = typeof PANTRY_CATEGORIES[number];

const CATEGORY_RULES: [PantryCategory, RegExp][] = [
  ["Pantry", /\b(oil|sauce|paste|stock|broth|vinegar|sugar|syrup|sweetener|honey|flour|starch|baking powder|baking soda|yeast|chocolate|cocoa|jam|mustard|mayonnaise|ketchup|nut butter|peanut butter|almond butter|coconut milk|coconut cream|rice paper)\b/],
  ["Seasoning", /\b(salt|black pepper|white pepper|peppercorn|cumin|paprika|cinnamon|turmeric|oregano|thyme|rosemary|basil|parsley|coriander|cilantro|dill|sage|bay leaf|bay leave|nutmeg|clove|cardamom|ginger powder|garlic powder|onion powder|chili powder|chilli powder|chili flake|chilli flake|red pepper flake|cayenne|allspice|saffron|seasoning|spice|curry powder|garam masala|vanilla|mint)\b/],
  ["Meat & seafood", /\b(chicken|beef|pork|turkey|lamb|duck|bacon|sausage|ham|veal|venison|steak|salmon|tuna|shrimp|prawn|cod|fish|trout|haddock|halibut|tilapia|anchovy|sardine|crab|lobster|scallop|clam|mussel|oyster|squid|calamari)\b/],
  ["Grains", /\b(rice|pasta|spaghetti|penne|fusilli|rigatoni|macaroni|orzo|lasagna|lasagne|noodle|quinoa|oat|oatmeal|barley|bulgur|couscous|farro|millet|buckwheat|polenta|bread|breadcrumb|panko|tortilla|pita)\b/],
  ["Beans, nuts & plant proteins", /\b(bean|lentil|chickpea|chickpeas|tofu|tempeh|seitan|edamame|peanut|almond|walnut|pecan|cashew|pistachio|hazelnut|macadamia|seed|tahini|hummus)\b/],
  ["Dairy & eggs", /\b(milk|cream|butter|cheese|cheddar|mozzarella|parmesan|feta|ricotta|gouda|yogurt|kefir|egg|ghee|buttermilk|mascarpone)\b/],
  ["Produce", /\b(onion|garlic|tomato|potato|carrot|celery|spinach|kale|lettuce|arugula|cabbage|broccoli|cauliflower|zucchini|eggplant|pepper|chili|chilli|cucumber|mushroom|pea|corn|asparagus|leek|shallot|beet|radish|squash|pumpkin|avocado|ginger|lemon|lime|orange|apple|banana|berry|strawberry|blueberry|raspberry|peach|pear|mango|pineapple|grape|melon|watermelon|coconut|date|raisin)\b/],
];

export function getPantryCategory(item: string): PantryCategory {
  const name = normalizePantryItem(item);
  return CATEGORY_RULES.find(([, pattern]) => pattern.test(name))?.[0] ?? "Pantry";
}
