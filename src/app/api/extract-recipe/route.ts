import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseRecipeJsonLd } from "@/lib/jsonld";
import { extractRecipeWithLlm } from "@/lib/llm-extract";

const FETCH_TIMEOUT_MS = 15000;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { url } = await request.json();
  if (typeof url !== "string" || !/^https?:\/\//.test(url)) {
    return NextResponse.json({ error: "A valid http(s) URL is required" }, { status: 400 });
  }

  let html: string;
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Accept: "text/html",
      },
      redirect: "follow",
    });
    if (!res.ok) throw new Error(`Site returned ${res.status}`);
    html = await res.text();
  } catch (err) {
    return NextResponse.json(
      { error: `Could not fetch that URL: ${err instanceof Error ? err.message : "unknown error"}` },
      { status: 422 }
    );
  }

  const recipe =
    parseRecipeJsonLd(html) ?? (await extractRecipeWithLlm(html).catch(() => null));

  if (!recipe) {
    return NextResponse.json(
      { error: "Could not extract a recipe from that page. Try pasting the recipe text instead." },
      { status: 422 }
    );
  }

  return NextResponse.json({ recipe });
}
