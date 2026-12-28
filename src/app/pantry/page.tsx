"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/client";
import { normalizePantryItem } from "@/lib/ingredients";
import { getPantryCategory, PANTRY_CATEGORIES } from "@/lib/pantry";

export default function PantryPage() {
  const [items, setItems] = useState<string[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [pantryLoading, setPantryLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const groups = PANTRY_CATEGORIES.map((category) => ({
    category,
    items: items.filter((item) => getPantryCategory(item) === category).sort((a, b) => a.localeCompare(b)),
  })).filter((group) => group.items.length > 0);

  useEffect(() => {
    let active = true;
    async function loadPantry() {
      const supabase = createClient();
      try {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error("Please sign in to access your pantry.");
        const { data, error: loadError } = await supabase
          .from("pantry_items")
          .select("name")
          .eq("user_id", user.id)
          .order("created_at")
          .order("name");
        if (loadError) throw new Error("Could not load your pantry. Please reload to try again.");
        if (active) {
          setItems((data ?? []).map((item) => item.name));
          setUserId(user.id);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your pantry.");
      } finally {
        if (active) setPantryLoading(false);
      }
    }
    loadPantry();
    return () => { active = false; };
  }, []);

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || saving) return;
    const value = normalizePantryItem(input);
    if (!value || items.includes(value)) {
      setInput("");
      inputRef.current?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error } = await createClient()
        .from("pantry_items")
        .upsert({ user_id: userId, name: value }, { onConflict: "user_id,name" });
      if (error) throw error;
      setItems((current) => [...current, value]);
      setInput("");
    } catch {
      setError("Could not save this ingredient. Please try again.");
    } finally {
      setSaving(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  async function removeItem(item: string) {
    if (!userId || saving) return;
    setSaving(true);
    setError(null);
    try {
      const { error } = await createClient()
        .from("pantry_items")
        .delete()
        .eq("user_id", userId)
        .eq("name", item);
      if (error) throw error;
      setItems((current) => current.filter((name) => name !== item));
    } catch {
      setError("Could not remove this ingredient. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Nav />
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-bold">Your pantry ingredients</h1>
        <p className="mt-1 text-sm text-gray-500">
          Ingredients are automatically organized into sections and saved to your account.
        </p>
        <Link href="/what-can-i-make" className="mt-3 inline-block text-sm font-medium text-orange-600 hover:underline">
          What can I make with these ingredients? →
        </Link>
        <form onSubmit={addItem} className="mt-4 flex gap-2">
          <input
            ref={inputRef}
            value={input}
            aria-label="Pantry ingredient"
            disabled={pantryLoading || !userId || saving}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. chicken thighs"
            className="min-w-0 flex-1 rounded-lg border px-3 py-2"
          />
          <button
            type="submit"
            disabled={pantryLoading || !userId || saving || !input.trim()}
            className="rounded-lg bg-orange-600 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            Add
          </button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        {pantryLoading && <p role="status" className="mt-3 text-sm text-gray-500">Loading your pantry…</p>}
        {saving && <p role="status" className="mt-3 text-sm text-gray-500">Saving…</p>}
        {!pantryLoading && !error && items.length === 0 && (
          <p className="mt-8 rounded-xl border border-dashed p-8 text-center text-gray-500">
            Your pantry is empty. Add an ingredient to get started.
          </p>
        )}
        <div className="mt-8 space-y-6">
          {groups.map(({ category, items: groupItems }) => (
            <section key={category} aria-label={category} className="rounded-xl border bg-white p-4 shadow-sm">
              <h2 className="font-semibold">{category} <span className="ml-1 text-sm font-normal text-gray-500">({groupItems.length})</span></h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {groupItems.map((item) => (
                  <li key={item} className="flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-sm">
                    {item}
                    <button
                      onClick={() => removeItem(item)}
                      disabled={saving}
                      aria-label={`Remove ${item}`}
                      className="px-1 py-0.5 text-orange-600 hover:text-orange-800 disabled:opacity-50"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
