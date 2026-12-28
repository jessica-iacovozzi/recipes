import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Nav } from "@/components/Nav";
import { getRecipeCategory, recipeCategoryFromSlug } from "@/lib/recipe-category";
import type { Recipe } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: slug } = await params;
  const category = recipeCategoryFromSlug(slug);
  if (!category) notFound();

  const supabase = await createClient();
  const { data: recipes } = await supabase
    .from("recipes")
    .select("*")
    .order("created_at", { ascending: false });

  const inCategory = ((recipes ?? []) as Recipe[]).filter(
    (r) => getRecipeCategory(r.title) === category
  );

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <Link href="/" className="text-sm text-gray-500 hover:text-orange-600">
          ← All categories
        </Link>
        <h1 className="mb-6 mt-2 text-2xl font-bold">{category}</h1>
        {inCategory.length === 0 ? (
          <div className="rounded-xl border border-dashed p-12 text-center text-gray-500">
            <p className="mb-2">No recipes in this category yet.</p>
            <Link href="/recipes/new" className="text-orange-600 underline">
              Add a recipe
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inCategory.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/recipes/${r.id}`}
                  className="block overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md"
                >
                  {r.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={r.image_url}
                      alt={r.title}
                      className="h-40 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-40 items-center justify-center bg-orange-100 text-4xl">
                      🍽
                    </div>
                  )}
                  <div className="p-4">
                    <h2 className="font-semibold leading-snug">{r.title}</h2>
                    {r.source_domain && (
                      <p className="mt-1 text-xs text-gray-500">{r.source_domain}</p>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
