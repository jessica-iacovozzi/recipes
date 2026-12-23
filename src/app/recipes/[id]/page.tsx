import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { RecipeDetail } from "@/components/RecipeDetail";
import type { Recipe, RecipeIngredient, RecipeStep } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function RecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: recipe } = await supabase
    .from("recipes")
    .select("*")
    .eq("id", id)
    .single();
  if (!recipe) notFound();

  const [{ data: ingredients }, { data: steps }] = await Promise.all([
    supabase.from("ingredients").select("*").eq("recipe_id", id).order("position"),
    supabase.from("steps").select("*").eq("recipe_id", id).order("position"),
  ]);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <RecipeDetail
          recipe={recipe as Recipe}
          ingredients={(ingredients ?? []) as RecipeIngredient[]}
          steps={(steps ?? []) as RecipeStep[]}
        />
      </main>
    </>
  );
}
