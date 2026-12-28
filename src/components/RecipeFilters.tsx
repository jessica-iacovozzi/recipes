import Link from "next/link";
import { RECIPE_CATEGORIES, recipeCategorySlug } from "@/lib/recipe-category";

export function RecipeFilters({ action, query, category }: {
  action: string;
  query: string;
  category: string;
}) {
  return (
    <form key={`${query}:${category}`} action={action} method="get" role="search" className="my-6 flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="recipe-search" className="mb-1 block text-sm font-medium">Search recipes</label>
        <input id="recipe-search" name="q" type="search" defaultValue={query} placeholder="Search by recipe name…" className="w-full rounded-lg border bg-white px-3 py-2 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200" />
      </div>
      <div>
        <label htmlFor="recipe-category" className="mb-1 block text-sm font-medium">Category</label>
        <select id="recipe-category" name="category" defaultValue={category} className="w-full rounded-lg border bg-white px-3 py-2 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200">
          <option value="">All categories</option>
          {RECIPE_CATEGORIES.map((name) => <option key={name} value={recipeCategorySlug(name)}>{name}</option>)}
        </select>
      </div>
      <button type="submit" className="rounded-lg bg-orange-600 px-4 py-2 font-medium text-white hover:bg-orange-700">Search</button>
      {(query || category) && <Link href={action} className="rounded-lg border px-4 py-2 text-center text-sm hover:bg-gray-50">Clear filters</Link>}
    </form>
  );
}
