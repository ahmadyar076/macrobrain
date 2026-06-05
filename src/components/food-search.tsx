"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useDebounce } from "@/lib/use-debounce";
import { LogFoodSheet } from "@/components/log-food-sheet";
import type { FoodResult, FoodSearchResponse } from "@/types/food";

export function FoodSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FoodResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<FoodResult | null>(null);

  const debouncedQuery = useDebounce(query.trim(), 350);

  function handleQueryChange(value: string) {
    setQuery(value);
    // Reset results in the event handler (not the effect) when the query is too
    // short to search — keeps the search effect free of synchronous setState.
    if (value.trim().length < 2) {
      setResults([]);
      setSearched(false);
    }
  }

  useEffect(() => {
    if (debouncedQuery.length < 2) return;

    const controller = new AbortController();
    // Show the spinner while the request is in flight.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);

    fetch(`/api/foods/search?q=${encodeURIComponent(debouncedQuery)}`, {
      signal: controller.signal,
    })
      .then((res) => res.json() as Promise<FoodSearchResponse>)
      .then((data) => {
        if (data.error) toast.error(data.error);
        setResults(data.foods ?? []);
        setSearched(true);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          toast.error("Search failed. Check your connection.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  function handleLogged() {
    setSelected(null);
    // Refresh server data so the dashboard reflects the new entry.
    router.refresh();
  }

  return (
    <div className="w-full max-w-md">
      {/* Search input */}
      <div className="glass flex items-center gap-2 rounded-2xl px-4 shadow-lg shadow-black/30 transition-colors focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/20">
        <SearchIcon />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          placeholder="Search foods, e.g. chicken breast"
          className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-muted/60"
        />
        {loading && (
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-muted/30 border-t-brand" />
        )}
      </div>

      {/* Results */}
      <div className="mt-4 space-y-2">
        {results.map((food) => (
          <button
            key={food.id}
            type="button"
            onClick={() => setSelected(food)}
            className="glass flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-all hover:border-brand/40 hover:bg-white/[0.08]"
          >
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand/10 ring-1 ring-white/10">
              <span className="text-sm font-bold leading-none text-brand">
                {Math.round(food.per100g.calories)}
              </span>
              <span className="text-[9px] text-muted">kcal</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{food.name}</p>
              <p className="truncate text-xs text-muted">
                {food.brand ? `${food.brand} · ` : ""}
                P{Math.round(food.per100g.protein)} · C
                {Math.round(food.per100g.carbs)} · F{Math.round(food.per100g.fat)}
                <span className="text-muted/60"> / 100g</span>
              </p>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
          </button>
        ))}

        {/* States */}
        {!loading && searched && results.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">
            No foods found for “{debouncedQuery}”.
          </p>
        )}
        {!searched && !loading && (
          <p className="py-10 text-center text-sm text-muted">
            Start typing to search the OpenFoodFacts database.
          </p>
        )}
      </div>

      {selected && (
        <LogFoodSheet
          food={selected}
          onClose={() => setSelected(null)}
          onLogged={handleLogged}
        />
      )}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-muted"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
