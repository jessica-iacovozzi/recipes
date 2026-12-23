export interface Ingredient {
  name: string;
  quantity: number | null;
  unit: string | null;
  originalText: string;
}

export interface Step {
  text: string;
}

export interface ParsedRecipe {
  title: string;
  image: string | null;
  servings: string | null;
  ingredients: Ingredient[];
  steps: Step[];
}

export interface Recipe {
  id: string;
  user_id: string;
  url: string;
  title: string;
  image_url: string | null;
  servings: string | null;
  source_domain: string | null;
  created_at: string;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  original_text: string;
  position: number;
}

export interface RecipeStep {
  id: string;
  recipe_id: string;
  position: number;
  text: string;
}
