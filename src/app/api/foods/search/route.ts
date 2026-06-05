import { NextResponse, type NextRequest } from "next/server";
import type { FoodResult } from "@/types/food";

/**
 * Backend proxy for OpenFoodFacts text search.
 *
 * Keeps the third-party call server-side (clean errors, a proper User-Agent as
 * OFF requests, response caching, and a payload trimmed to just what we need).
 */

const OFF_ENDPOINT = "https://world.openfoodfacts.org/cgi/search.pl";
const USER_AGENT = "MacroBrain/0.1 (macro-tracking PWA)";
const MAX_ATTEMPTS = 3;
const PER_ATTEMPT_TIMEOUT_MS = 6000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Fetch with retry — OpenFoodFacts intermittently returns 503/429 under load.
 * Retries transient upstream errors and timeouts with a short backoff.
 * (Route Handlers aren't request-memoized, so each attempt truly re-hits.)
 */
async function fetchWithRetry(url: string): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(PER_ATTEMPT_TIMEOUT_MS),
        next: { revalidate: 3600 }, // cache successful queries for 1h
      });
      if (res.ok) return res;
      // Only 5xx / rate-limit are worth retrying.
      if (res.status < 500 && res.status !== 429) return res;
      lastError = new Error(`OpenFoodFacts responded ${res.status}`);
    } catch (error) {
      lastError = error; // network error or timeout
    }
    if (attempt < MAX_ATTEMPTS - 1) await sleep(250 * (attempt + 1));
  }

  throw lastError ?? new Error("OpenFoodFacts request failed");
}

function toNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

interface OffProduct {
  code?: string | number;
  product_name?: string;
  brands?: string;
  serving_quantity?: string | number;
  nutriments?: Record<string, unknown>;
}

function normalize(product: OffProduct): FoodResult | null {
  const name = (product.product_name ?? "").trim();
  const n = product.nutriments ?? {};
  const calories = toNumber(n["energy-kcal_100g"]);

  // Skip entries without a name or usable calorie data — useless for logging.
  if (!name || calories <= 0) return null;

  const brand = (product.brands ?? "").split(",")[0]?.trim() || undefined;
  const servingSize = product.serving_quantity
    ? toNumber(product.serving_quantity) || undefined
    : undefined;

  return {
    id: String(product.code ?? name),
    name,
    brand,
    per100g: {
      calories,
      protein: toNumber(n["proteins_100g"]),
      carbs: toNumber(n["carbohydrates_100g"]),
      fat: toNumber(n["fat_100g"]),
    },
    servingSize,
  };
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) {
    return NextResponse.json({ foods: [] });
  }

  const params = new URLSearchParams({
    search_terms: q,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "20",
    fields: "code,product_name,brands,serving_quantity,nutriments",
  });

  try {
    const res = await fetchWithRetry(`${OFF_ENDPOINT}?${params.toString()}`);
    if (!res.ok) throw new Error(`OpenFoodFacts responded ${res.status}`);

    const data = (await res.json()) as { products?: OffProduct[] };
    const foods = (data.products ?? [])
      .map(normalize)
      .filter((f): f is FoodResult => f !== null);

    return NextResponse.json({ foods });
  } catch (error) {
    console.error("OpenFoodFacts search failed:", error);
    return NextResponse.json(
      { foods: [], error: "Search is temporarily unavailable." },
      { status: 502 },
    );
  }
}
