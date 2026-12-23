"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { convertQuantity, convertTemperature, formatQuantity, type UnitSystem } from "@/lib/units";
import type { Recipe, RecipeIngredient, RecipeStep } from "@/lib/types";

interface Props {
  recipe: Recipe;
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
}

function UnitToggle({
  system,
  onChange,
}: {
  system: UnitSystem;
  onChange: (s: UnitSystem) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border bg-gray-100 p-0.5 text-sm" role="group" aria-label="Unit system">
      {(["metric", "imperial"] as const).map((s) => (
        <button
          key={s}
          onClick={() => onChange(s)}
          aria-pressed={system === s}
          className={`rounded-md px-3 py-1 capitalize ${
            system === s ? "bg-white font-medium shadow-sm" : "text-gray-500"
          }`}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

function displayStep(text: string, system: UnitSystem): string {
  // Convert °F ↔ °C mentions inside step text
  return text.replace(/(\d+)\s*°\s*([CF])\b/gi, (_, n, u) => {
    const from = u.toUpperCase() as "C" | "F";
    const to = system === "metric" ? "C" : "F";
    return `${convertTemperature(Number(n), from, to)}°${to}`;
  });
}

export function RecipeDetail({ recipe, ingredients, steps }: Props) {
  const router = useRouter();
  const [system, setSystem] = useState<UnitSystem>("metric");
  const [checked, setChecked] = useState<Set<number>>(new Set());

  function toggleStep(i: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) {
        next.delete(i);
      } else {
        next.add(i);
      }
      return next;
    });
  }

  async function handleDelete() {
    if (!confirm("Delete this recipe?")) return;
    const supabase = createClient();
    await supabase.from("recipes").delete().eq("id", recipe.id);
    router.push("/");
    router.refresh();
  }

  return (
    <article>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{recipe.title}</h1>
          <div className="mt-1 flex gap-3 text-sm text-gray-500">
            {recipe.servings && <span>Serves {recipe.servings}</span>}
            <a href={recipe.url} target="_blank" rel="noreferrer" className="text-orange-600 underline">
              Source{recipe.source_domain ? `: ${recipe.source_domain}` : ""}
            </a>
          </div>
        </div>
        <button onClick={handleDelete} className="text-sm text-gray-400 hover:text-red-600">
          Delete
        </button>
      </div>

      {recipe.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={recipe.image_url}
          alt={recipe.title}
          className="mt-4 h-64 w-full rounded-xl object-cover"
        />
      )}

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Ingredients</h2>
        <UnitToggle system={system} onChange={setSystem} />
      </div>
      <ul className="mt-3 divide-y rounded-xl border bg-white">
        {ingredients.map((ing) => {
          const { quantity, unit, converted } = convertQuantity(ing.quantity, ing.unit, system);
          return (
            <li key={ing.id} className="flex items-baseline gap-2 px-4 py-2 text-sm">
              {quantity != null ? (
                <span className="font-medium tabular-nums">
                  {formatQuantity(quantity)} {unit ?? ""}
                </span>
              ) : null}
              <span className="text-gray-700">
                {quantity != null ? ing.original_text.replace(/^[\d\s/.,½¼¾⅓⅔⅛⅜⅝⅞-]+\s*[a-zA-Z.]*\s*/, "") : ing.original_text}
              </span>
              {converted && (
                <span className="ml-auto text-xs text-gray-400">({ing.original_text})</span>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 text-xl font-semibold">Steps</h2>
      <ol className="mt-3 flex flex-col gap-3">
        {steps.map((step, i) => (
          <li key={step.id}>
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-4 transition ${
                checked.has(i) ? "opacity-50" : ""
              }`}
            >
              <input
                type="checkbox"
                checked={checked.has(i)}
                onChange={() => toggleStep(i)}
                className="mt-1 h-4 w-4 accent-orange-600"
                aria-label={`Mark step ${i + 1} done`}
              />
              <div>
                <span className="mr-2 font-semibold text-orange-600">Step {i + 1}</span>
                <span className={checked.has(i) ? "line-through" : ""}>
                  {displayStep(step.text, system)}
                </span>
              </div>
            </label>
          </li>
        ))}
      </ol>
    </article>
  );
}
