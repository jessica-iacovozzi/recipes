import type { ParsedRecipe } from "./types";
import { ingredientFromText } from "./jsonld";
import { decodeEntities } from "./ingredients";

// LLM fallback extraction via any OpenAI-compatible chat-completions API
// (OpenRouter by default — set AI_API_KEY and optionally AI_BASE_URL/AI_MODEL).

const SYSTEM_PROMPT = `You extract recipe data from web page text. Return ONLY valid JSON matching this shape:
{
  "title": string,
  "image": string | null,
  "servings": string | null,
  "ingredients": string[],  // each a full line like "2 cups all-purpose flour"
  "steps": string[]         // ordered instruction sentences
}
No markdown fences, no commentary. If the page has no recipe, return {"error":"no_recipe"}.`;

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 24000);
}

export async function extractRecipeWithLlm(html: string): Promise<ParsedRecipe> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) throw new Error("AI_API_KEY is not configured");

  const baseUrl = process.env.AI_BASE_URL ?? "https://openrouter.ai/api/v1";
  const model = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: stripHtml(html) },
      ],
      response_format: { type: "json_object" },
      temperature: 0,
    }),
  });

  if (!res.ok) {
    throw new Error(`AI extraction failed: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("AI returned empty response");

  const parsed = JSON.parse(content);
  if (parsed.error) throw new Error("No recipe found on this page");

  return {
    title: decodeEntities(parsed.title ?? "Untitled recipe"),
    image: parsed.image ?? null,
    servings: parsed.servings ? decodeEntities(parsed.servings) : null,
    ingredients: (parsed.ingredients ?? []).map((t: string) => ingredientFromText(t)),
    steps: (parsed.steps ?? []).map((text: string) => ({ text: decodeEntities(text) })),
  };
}
