"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { ParsedRecipe } from "@/lib/types";

export default function NewRecipePage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [recipe, setRecipe] = useState<ParsedRecipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRecipe(null);
    const res = await fetch("/api/extract-recipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return setError(data.error ?? "Extraction failed");
    setRecipe(data.recipe);
  }

  function updateIngredient(i: number, value: string) {
    if (!recipe) return;
    const ingredients = [...recipe.ingredients];
    ingredients[i] = { ...ingredients[i], originalText: value };
    setRecipe({ ...recipe, ingredients });
  }

  function updateStep(i: number, value: string) {
    if (!recipe) return;
    const steps = [...recipe.steps];
    steps[i] = { text: value };
    setRecipe({ ...recipe, steps });
  }

  async function handleSave() {
    if (!recipe) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("Not signed in");
      setSaving(false);
      return;
    }

    const { data: inserted, error: insertError } = await supabase
      .from("recipes")
      .insert({
        user_id: user.id,
        url,
        title: recipe.title,
        image_url: recipe.image,
        servings: recipe.servings,
        source_domain: new URL(url).hostname.replace(/^www\./, ""),
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      setError(insertError?.message ?? "Could not save recipe");
      setSaving(false);
      return;
    }

    const recipeId = inserted.id;
    await supabase.from("ingredients").insert(
      recipe.ingredients.map((ing, i) => ({
        recipe_id: recipeId,
        name: ing.name,
        quantity: ing.quantity,
        unit: ing.unit,
        original_text: ing.originalText,
        position: i,
      }))
    );
    await supabase.from("steps").insert(
      recipe.steps.map((s, i) => ({ recipe_id: recipeId, position: i, text: s.text }))
    );

    router.push(`/recipes/${recipeId}`);
    router.refresh();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">
        ← Back to recipes
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold">Add a recipe</h1>

      <form onSubmit={handleExtract} className="flex gap-2">
        <input
          type="url"
          required
          placeholder="Paste a recipe link…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1 rounded-lg border px-3 py-2"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-orange-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {loading ? "Importing…" : "Import"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {recipe && (
        <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
          <input
            value={recipe.title}
            onChange={(e) => setRecipe({ ...recipe, title: e.target.value })}
            className="w-full rounded-lg border px-3 py-2 text-xl font-bold"
          />
          {recipe.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={recipe.image}
              alt={recipe.title}
              className="mt-4 h-48 w-full rounded-lg object-cover"
            />
          )}

          <h2 className="mb-2 mt-6 font-semibold">Ingredients</h2>
          <ul className="flex flex-col gap-2">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex items-center gap-2">
                <input
                  value={ing.originalText}
                  onChange={(e) => updateIngredient(i, e.target.value)}
                  className="flex-1 rounded border px-2 py-1 text-sm"
                />
                <button
                  type="button"
                  aria-label={`Remove ingredient ${i + 1}`}
                  onClick={() =>
                    setRecipe({
                      ...recipe,
                      ingredients: recipe.ingredients.filter((_, j) => j !== i),
                    })
                  }
                  className="text-gray-400 hover:text-red-600"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>

          <h2 className="mb-2 mt-6 font-semibold">Steps</h2>
          <ol className="flex flex-col gap-2">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 text-sm font-medium text-gray-400">{i + 1}.</span>
                <textarea
                  value={step.text}
                  onChange={(e) => updateStep(i, e.target.value)}
                  rows={2}
                  className="flex-1 rounded border px-2 py-1 text-sm"
                />
              </li>
            ))}
          </ol>

          <button
            onClick={handleSave}
            disabled={saving}
            className="mt-6 w-full rounded-lg bg-orange-600 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save recipe"}
          </button>
        </section>
      )}
    </main>
  );
}
