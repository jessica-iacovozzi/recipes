"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/client";
import { computeCoverage, normalizePantryItem } from "@/lib/ingredients";

const STORAGE_KEY = "pantry-items";

interface RecipeRow {
  id: string;
  title: string;
  image_url: string | null;
}

interface RankedRecipe {
  recipe: RecipeRow;
  missing: string[];
  coverage: number;
}

export default function PantryPage() {
  const [items, setItems] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState("");
  const [ranked, setRanked] = useState<RankedRecipe[]>([]);
  const [loading, setLoading] = useState(true);

  function persist(next: string[]) {
    setItems(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    const value = normalizePantryItem(input);
    if (!value || items.includes(value)) return setInput("");
    persist([...items, value]);
    setInput("");
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data: recipes } = await supabase
        .from("recipes")
        .select("id, title, image_url")
        .order("created_at", { ascending: false });
      const { data: ingredients } = await supabase
        .from("ingredients")
        .select("recipe_id, original_text");

      const byRecipe = new Map<string, string[]>();
      for (const ing of ingredients ?? []) {
        byRecipe.set(ing.recipe_id, [...(byRecipe.get(ing.recipe_id) ?? []), ing.original_text]);
      }

      const results = (recipes ?? [])
        .map((r) => {
          const names = byRecipe.get(r.id) ?? [];
          const { missing, coverage } = computeCoverage(names, items);
          return { recipe: r, missing, coverage };
        })
        .filter((r) => items.length === 0 || r.coverage > 0)
        .sort((a, b) => b.coverage - a.coverage);

      setRanked(results);
      setLoading(false);
    }
    load();
  }, [items]);

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">What can I make?</h1>
        <p className="mt-1 text-sm text-gray-500">
          Enter the ingredients you have on hand.
        </p>

        <form onSubmit={addItem} className="mt-4 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. chicken thighs, spinach, garlic…"
            className="flex-1 rounded-lg border px-3 py-2"
          />
          <button
            type="submit"
            className="rounded-lg bg-orange-600 px-4 py-2 font-medium text-white"
          >
            Add
          </button>
        </form>

        {items.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {items.map((item) => (
              <li
                key={item}
                className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-sm"
              >
                {item}
                <button
                  onClick={() => persist(items.filter((i) => i !== item))}
                  aria-label={`Remove ${item}`}
                  className="text-orange-500 hover:text-orange-800"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}

        <section className="mt-8">
          {loading ? (
            <p className="text-gray-500">Loading…</p>
          ) : ranked.length === 0 ? (
            <p className="text-gray-500">
              {items.length === 0
                ? "Add some ingredients to see matching recipes."
                : "No saved recipes match your ingredients yet."}
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {ranked.map(({ recipe, missing, coverage }) => (
                <li key={recipe.id} className="rounded-xl border bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-4">
                    <Link
                      href={`/recipes/${recipe.id}`}
                      className="font-semibold hover:text-orange-600"
                    >
                      {recipe.title}
                    </Link>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-28 overflow-hidden rounded-full bg-gray-200">
                        <div
                          className="h-full rounded-full bg-orange-500"
                          style={{ width: `${Math.round(coverage * 100)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right text-sm font-medium tabular-nums">
                        {Math.round(coverage * 100)}%
                      </span>
                    </div>
                  </div>
                  {missing.length > 0 && (
                    <p className="mt-2 text-sm text-gray-500">
                      Missing: {missing.join(", ")}
                    </p>
                  )}
                  {coverage === 1 && (
                    <p className="mt-2 text-sm font-medium text-green-600">
                      You have everything — cook it tonight!
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
