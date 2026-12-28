"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { ParsedRecipe } from "@/lib/types";
import type { SupabaseClient, User } from "@supabase/supabase-js";

interface BulkResult {
  url: string;
  status: "imported" | "skipped";
  title?: string;
  error?: string;
}

function parseUrls(input: string): string[] {
  const seen = new Set<string>();
  return input
    .split(/[\n,]+/)
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter((s) => /^https?:\/\//.test(s))
    .filter((s) => !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

async function findExistingUrls(supabase: SupabaseClient, urls: string[]): Promise<Set<string>> {
  const candidates = urls.flatMap((u) => [u, `${u}/`]);
  const { data } = await supabase
    .from("recipes")
    .select("url")
    .in("url", candidates);
  return new Set((data ?? []).map((r) => r.url.replace(/\/+$/, "").toLowerCase()));
}

async function saveRecipe(
  supabase: SupabaseClient,
  user: User,
  url: string,
  recipe: ParsedRecipe
): Promise<{ id: string } | { error: string }> {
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
    return { error: insertError?.message ?? "Could not save recipe" };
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
  await supabase
    .from("steps")
    .insert(recipe.steps.map((s, i) => ({ recipe_id: recipeId, position: i, text: s.text })));

  return { id: recipeId };
}

export default function NewRecipePage() {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [url, setUrl] = useState("");
  const [recipe, setRecipe] = useState<ParsedRecipe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkResult[] | null>(null);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  async function handleExtract(e: React.FormEvent) {
    e.preventDefault();
    const urls = parseUrls(input);
    if (!urls.length) return setError("No valid links found");

    setLoading(true);
    setError(null);
    setRecipe(null);
    setBulkResults(null);
    setBulkProgress(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return setError("Not signed in");
    }

    const existing = await findExistingUrls(supabase, urls);
    const fresh = urls.filter((u) => !existing.has(u.toLowerCase()));
    const dupes: BulkResult[] = urls
      .filter((u) => existing.has(u.toLowerCase()))
      .map((u) => ({ url: u, status: "skipped" as const, error: "Already imported" }));

    if (!fresh.length) {
      setLoading(false);
      if (urls.length === 1) return setError("That recipe is already imported");
      setBulkResults(dupes);
      setBulkProgress({ done: dupes.length, total: urls.length });
      return;
    }

    if (fresh.length === 1 && urls.length === 1) {
      const res = await fetch("/api/extract-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: fresh[0] }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) return setError(data.error ?? "Extraction failed");
      setUrl(fresh[0]);
      setRecipe(data.recipe);
      return;
    }

    const total = urls.length;
    setBulkProgress({ done: dupes.length, total });
    const results: BulkResult[] = [...dupes];
    setBulkResults([...results]);
    for (const u of fresh) {
      results.push(await importOne(supabase, user, u));
      setBulkResults([...results]);
      setBulkProgress({ done: results.length, total });
    }
    setLoading(false);
    router.refresh();
  }

  async function importOne(
    supabase: SupabaseClient,
    user: User,
    u: string
  ): Promise<BulkResult> {
    try {
      const res = await fetch("/api/extract-recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: u }),
      });
      const data = await res.json();
      if (!res.ok) return { url: u, status: "skipped", error: data.error ?? "Extraction failed" };

      const saved = await saveRecipe(supabase, user, u, data.recipe);
      if ("error" in saved) return { url: u, status: "skipped", error: saved.error };
      return { url: u, status: "imported", title: data.recipe.title };
    } catch (err) {
      return {
        url: u,
        status: "skipped",
        error: err instanceof Error ? err.message : "Unknown error",
      };
    }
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

    const saved = await saveRecipe(supabase, user, url, recipe);
    if ("error" in saved) {
      setError(saved.error);
      setSaving(false);
      return;
    }

    router.push(`/recipes/${saved.id}`);
    router.refresh();
  }

  const importedCount = bulkResults?.filter((r) => r.status === "imported").length ?? 0;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">
        ← Back to recipes
      </Link>
      <h1 className="mb-6 mt-2 text-2xl font-bold">Add a recipe</h1>

      <form onSubmit={handleExtract} className="flex flex-col gap-2">
        <textarea
          required
          rows={4}
          placeholder="Paste one or more recipe links, separated by commas or new lines…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="w-full rounded-lg border px-3 py-2"
        />
        <button
          type="submit"
          disabled={loading}
          className="self-end rounded-lg bg-orange-600 px-4 py-2 font-medium text-white disabled:opacity-50"
        >
          {loading ? "Importing…" : "Import"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {bulkProgress && (
        <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
          <p className="text-sm text-gray-600">
            {bulkProgress.done < bulkProgress.total
              ? `Importing ${bulkProgress.done} of ${bulkProgress.total}…`
              : `Done — ${importedCount} of ${bulkProgress.total} recipes imported.`}
          </p>
          {bulkResults && (
            <ul className="mt-4 flex flex-col gap-2">
              {bulkResults.map((r, i) => (
                <li key={i} className="text-sm">
                  {r.status === "imported" ? (
                    <span className="text-green-700">
                      ✓ {r.title ?? r.url}
                    </span>
                  ) : (
                    <span className="text-red-600">
                      ✕ {r.url} — {r.error}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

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
