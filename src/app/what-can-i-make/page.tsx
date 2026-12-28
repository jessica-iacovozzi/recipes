import Image from "next/image";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { computeCoverage } from "@/lib/ingredients";
import { RecipeFilters } from "@/components/RecipeFilters";
import { getRecipeCategory, recipeCategoryFromSlug, recipeCategorySlug, RECIPE_CATEGORIES } from "@/lib/recipe-category";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 15;

export default async function WhatCanIMakePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; q?: string | string[]; category?: string | string[] }>;
}) {
  const { page, q, category: categoryParam } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const category = recipeCategoryFromSlug(typeof categoryParam === "string" ? categoryParam : "");
  const requestedPage = Math.max(1, Number.parseInt(typeof page === "string" ? page : "1", 10) || 1);
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return <><Nav /><main className="mx-auto max-w-3xl px-4 py-8"><p role="alert">Please sign in to access your pantry.</p></main></>;
  }

  const [pantryResult, recipesResult, ingredientsResult] = await Promise.all([
    supabase.from("pantry_items").select("name").eq("user_id", user.id),
    supabase.from("recipes").select("id, title, image_url").order("created_at", { ascending: false }),
    supabase.from("ingredients").select("recipe_id, original_text"),
  ]);
  const error = pantryResult.error || recipesResult.error || ingredientsResult.error;
  const items = (pantryResult.data ?? []).map((item) => item.name);
  const byRecipe = new Map<string, string[]>();
  for (const ingredient of ingredientsResult.data ?? []) {
    const names = byRecipe.get(ingredient.recipe_id) ?? [];
    names.push(ingredient.original_text);
    byRecipe.set(ingredient.recipe_id, names);
  }
  const ranked = items.length === 0 ? [] : (recipesResult.data ?? [])
    .map((recipe) => ({
      recipe,
      category: getRecipeCategory(recipe.title),
      ...computeCoverage(byRecipe.get(recipe.id) ?? [], items),
    }))
    .filter(({ coverage }) => coverage > 0)
    .sort((a, b) =>
      b.coverage - a.coverage ||
      RECIPE_CATEGORIES.indexOf(a.category) - RECIPE_CATEGORIES.indexOf(b.category)
    );
  const filtered = ranked.filter(({ recipe, category: recipeCategory }) =>
    recipe.title.toLowerCase().includes(query.toLowerCase()) &&
    (!category || recipeCategory === category)
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(requestedPage, totalPages);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  function pageHref(page: number) {
    const params = new URLSearchParams({ page: String(page) });
    if (query) params.set("q", query);
    if (category) params.set("category", recipeCategorySlug(category));
    return `/what-can-i-make?${params}`;
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">What can I make?</h1>
        <p className="mt-1 text-sm text-gray-500">Saved recipes ranked by the ingredients in your pantry.</p>
        <Link href="/pantry" className="mt-3 inline-block text-sm font-medium text-orange-600 hover:underline">
          Manage pantry ingredients ({items.length}) →
        </Link>
        <RecipeFilters action="/what-can-i-make" query={query} category={category ? recipeCategorySlug(category) : ""} />
        <section aria-label="Matching recipes" className="mt-8">
          {error ? (
            <p role="alert" className="text-red-600">Could not load recipe matches. Please reload to try again.</p>
          ) : ranked.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-gray-500">
              {items.length === 0 ? "Add ingredients to your pantry to see matching recipes." : "No saved recipes match your ingredients yet."}
            </p>
          ) : filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-gray-500">No pantry matches fit your search and category. Try another name or clear the filters.</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-gray-500">{filtered.length} matching recipe{filtered.length === 1 ? "" : "s"}</p>
              <ul className="flex flex-col gap-4">
                {visible.map(({ recipe, category, missing, coverage }) => (
                  <li key={recipe.id} className="flex items-start gap-4 rounded-xl border bg-white p-4 shadow-sm">
                    <Link href={`/recipes/${recipe.id}`} aria-label={`View ${recipe.title}`} className="shrink-0">
                      {recipe.image_url ? (
                        <Image src={recipe.image_url} alt={recipe.title} width={96} height={96} unoptimized className="h-20 w-20 rounded-lg object-cover sm:h-24 sm:w-24" />
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-orange-50 p-2 text-center text-xs text-gray-500 sm:h-24 sm:w-24">No image</div>
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link href={`/recipes/${recipe.id}`} className="font-semibold hover:text-orange-600">{recipe.title}</Link>
                      <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{category}</span>
                      <div className="mt-2 flex items-center gap-2">
                        <div role="progressbar" aria-label="Ingredients available" aria-valuenow={Math.round(coverage * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-28 overflow-hidden rounded-full bg-gray-200">
                          <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.round(coverage * 100)}%` }} />
                        </div>
                        <span className="text-sm font-medium tabular-nums">{Math.round(coverage * 100)}%</span>
                      </div>
                      {missing.length > 0 && <p className="mt-2 break-words text-sm text-gray-500">Missing: {missing.join(", ")}</p>}
                      {coverage === 1 && <p className="mt-2 text-sm font-medium text-green-600">You have everything — cook it tonight!</p>}
                    </div>
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <nav aria-label="Recipe pagination" className="mt-6 flex items-center justify-center gap-4 text-sm">
                  {current > 1 ? (
                    <Link href={pageHref(current - 1)} className="rounded-lg border px-3 py-1.5 hover:bg-gray-50">← Previous</Link>
                  ) : <span className="rounded-lg border px-3 py-1.5 text-gray-300">← Previous</span>}
                  <span className="text-gray-600">Page {current} of {totalPages}</span>
                  {current < totalPages ? (
                    <Link href={pageHref(current + 1)} className="rounded-lg border px-3 py-1.5 hover:bg-gray-50">Next →</Link>
                  ) : <span className="rounded-lg border px-3 py-1.5 text-gray-300">Next →</span>}
                </nav>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
