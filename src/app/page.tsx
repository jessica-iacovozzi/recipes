import Image from "next/image";
import Link from "next/link";
import { RecipeFilters } from "@/components/RecipeFilters";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/Nav";
import {
  getRecipeCategory,
  recipeCategorySlug,
  recipeCategoryFromSlug,
  RECIPE_CATEGORIES,
} from "@/lib/recipe-category";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; category?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const category = recipeCategoryFromSlug(typeof params.category === "string" ? params.category : "");
  const isFiltered = Boolean(query || category);
  const supabase = await createClient();
  const { data: recipes } = await supabase
    .from("recipes")
    .select("id, title, image_url")
    .order("created_at", { ascending: false });

  const filtered = (recipes ?? []).filter((recipe) =>
    recipe.title.toLowerCase().includes(query.toLowerCase()) &&
    (!category || getRecipeCategory(recipe.title) === category)
  );
  const groups = RECIPE_CATEGORIES.map((category) => ({
    category,
    recipes: (recipes ?? []).filter((r) => getRecipeCategory(r.title) === category),
  })).filter((g) => g.recipes.length > 0);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-bold">Your saved recipes</h1>
        <RecipeFilters action="/" query={query} category={category ? recipeCategorySlug(category) : ""} />
        {isFiltered ? (
          <section aria-label="Recipe search results">
            <p className="mb-4 text-sm text-gray-500">{filtered.length} recipe{filtered.length === 1 ? "" : "s"} found</p>
            {filtered.length === 0 ? (
              <p className="rounded-xl border border-dashed p-12 text-center text-gray-500">No recipes match your search and category. Try another name or clear the filters.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((recipe) => (
                  <li key={recipe.id}>
                    <Link href={`/recipes/${recipe.id}`} className="block overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md">
                      {recipe.image_url ? (
                        <Image src={recipe.image_url} alt={recipe.title} width={400} height={160} unoptimized className="h-40 w-full object-cover" />
                      ) : (
                        <div className="flex h-40 items-center justify-center bg-orange-50 text-sm text-gray-500">No image</div>
                      )}
                      <div className="p-4">
                        <h2 className="font-semibold leading-snug">{recipe.title}</h2>
                        <p className="mt-1 text-xs text-gray-500">{getRecipeCategory(recipe.title)}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : groups.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center text-gray-500">
            <p className="mb-2">No recipes yet.</p>
            <Link href="/recipes/new" className="text-orange-600 underline">
              Add your first recipe
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(({ category, recipes: groupRecipes }) => {
              const cover = groupRecipes.find((r) => r.image_url);
              return (
                <li key={category}>
                  <Link
                    href={`/categories/${recipeCategorySlug(category)}`}
                    className="block overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md"
                  >
                    {cover?.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={cover.image_url}
                        alt={category}
                        className="h-40 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-40 items-center justify-center bg-orange-100 text-4xl">
                        🍽
                      </div>
                    )}
                    <div className="p-4">
                      <h2 className="font-semibold leading-snug">{category}</h2>
                      <p className="mt-1 text-xs text-gray-500">
                        {groupRecipes.length} recipe{groupRecipes.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
