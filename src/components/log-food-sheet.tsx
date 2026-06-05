"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import type { MealType } from "@/types/database";
import type { FoodResult } from "@/types/food";

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

function defaultMealType(hour: number): MealType {
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

/** Format a Date for a <input type="datetime-local"> value (local time). */
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function LogFoodSheet({
  food,
  onClose,
  onLogged,
}: {
  food: FoodResult;
  onClose: () => void;
  onLogged: () => void;
}) {
  const now = useMemo(() => new Date(), []);
  const [grams, setGrams] = useState(
    food.servingSize ? String(food.servingSize) : "100",
  );
  const [mealType, setMealType] = useState<MealType>(
    defaultMealType(now.getHours()),
  );
  const [consumedAt, setConsumedAt] = useState(toLocalInputValue(now));
  const [saving, setSaving] = useState(false);

  const gramsNum = Number(grams);
  const valid = Number.isFinite(gramsNum) && gramsNum > 0 && gramsNum <= 5000;
  const factor = valid ? gramsNum / 100 : 0;

  const scaled = {
    calories: Math.round(food.per100g.calories * factor),
    protein: round1(food.per100g.protein * factor),
    carbs: round1(food.per100g.carbs * factor),
    fat: round1(food.per100g.fat * factor),
  };

  async function handleSubmit() {
    if (saving) return;
    if (!valid) {
      toast.error("Enter a serving between 1 and 5000 g.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) throw userError ?? new Error("Not signed in.");

      const { error } = await supabase.from("food_logs").insert({
        user_id: user.id,
        food_name: food.brand ? `${food.name} · ${food.brand}` : food.name,
        calories: scaled.calories,
        protein_g: scaled.protein,
        carbs_g: scaled.carbs,
        fat_g: scaled.fat,
        meal_type: mealType,
        consumed_at: new Date(consumedAt).toISOString(),
      });
      if (error) throw error;

      toast.success("Logged!", {
        description: `${scaled.calories} kcal · ${food.name}`,
      });
      onLogged();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not log this food.";
      toast.error("Logging failed", { description: message });
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* Sheet */}
      <div className="animate-step glass relative w-full max-w-md rounded-t-3xl p-6 shadow-2xl shadow-black/60 sm:rounded-3xl">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/15 sm:hidden" />
        <div className="mb-5">
          <h2 className="pr-8 text-lg font-semibold leading-tight tracking-tight">
            {food.name}
          </h2>
          {food.brand && (
            <p className="text-xs text-muted">{food.brand}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-muted transition-colors hover:text-foreground"
        >
          ✕
        </button>

        {/* Serving size */}
        <label htmlFor="grams" className="mb-1.5 block text-sm text-muted">
          Serving size
        </label>
        <div className="flex items-center rounded-xl border border-white/10 bg-white/[0.04] px-4 transition-colors focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/20">
          <input
            id="grams"
            type="number"
            inputMode="decimal"
            value={grams}
            onChange={(e) => setGrams(e.target.value)}
            className="w-full bg-transparent py-3 text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="ml-2 shrink-0 text-xs text-muted">grams</span>
        </div>

        {/* Live macro preview */}
        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          <Preview label="kcal" value={scaled.calories} />
          <Preview label="P" value={scaled.protein} color="text-protein" />
          <Preview label="C" value={scaled.carbs} color="text-carbs" />
          <Preview label="F" value={scaled.fat} color="text-fat" />
        </div>

        {/* Meal type */}
        <span className="mb-1.5 mt-5 block text-sm text-muted">Meal</span>
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 text-xs font-medium">
          {MEAL_TYPES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMealType(m)}
              className={`rounded-lg px-2 py-2 capitalize transition-colors ${
                mealType === m
                  ? "bg-brand text-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Time */}
        <label htmlFor="time" className="mb-1.5 mt-5 block text-sm text-muted">
          Time
        </label>
        <input
          id="time"
          type="datetime-local"
          value={consumedAt}
          onChange={(e) => setConsumedAt(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm outline-none transition-colors focus:border-brand/60 focus:ring-2 focus:ring-brand/20 [color-scheme:dark]"
        />

        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving || !valid}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3.5 text-sm font-semibold text-black shadow-lg shadow-brand/30 transition-colors hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none"
        >
          {saving && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-black/30 border-t-black" />
          )}
          Add to log
        </button>
      </div>
    </div>
  );
}

function Preview({
  label,
  value,
  color = "text-foreground",
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] py-2">
      <div className={`text-sm font-bold ${color}`}>{value}</div>
      <div className="text-[10px] text-muted">{label}</div>
    </div>
  );
}
