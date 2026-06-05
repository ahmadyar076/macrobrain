import type { GoalType, Sex } from "@/types/database";

/**
 * Macro & calorie target math for body recomposition.
 *
 * Pipeline: Mifflin-St Jeor BMR → TDEE (× activity) → goal calorie adjustment
 * → protein from bodyweight, fat as a % of calories, carbs as the remainder.
 * Pure functions — easy to unit-test and reuse on client or server.
 */

export interface BodyMetrics {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
  goal: GoalType;
}

export interface MacroTargets {
  target_calories: number;
  target_protein: number;
  target_carbs: number;
  target_fat: number;
}

/**
 * Assumed activity level (≈ "lightly active"). Onboarding intentionally keeps
 * inputs minimal; this can be promoted to a user-selectable field later without
 * touching the rest of the pipeline.
 */
const ACTIVITY_FACTOR = 1.4;

/** Calorie adjustment vs. maintenance, by goal. */
const GOAL_CALORIE_MULTIPLIER: Record<GoalType, number> = {
  fat_loss: 0.8, // ~20% deficit
  muscle_building: 1.1, // ~10% surplus
};

/** Protein grams per kg of bodyweight, by goal. */
const PROTEIN_G_PER_KG: Record<GoalType, number> = {
  fat_loss: 2.0, // higher to preserve lean mass in a deficit
  muscle_building: 1.8,
};

/** Share of total calories coming from dietary fat. */
const FAT_CALORIE_SHARE = 0.25;

const CALORIES_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;

/** Basal Metabolic Rate via the Mifflin-St Jeor equation. */
export function calculateBmr({
  weightKg,
  heightCm,
  age,
  sex,
}: Pick<BodyMetrics, "weightKg" | "heightCm" | "age" | "sex">): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

/** Total Daily Energy Expenditure (maintenance calories). */
export function calculateTdee(metrics: BodyMetrics): number {
  return calculateBmr(metrics) * ACTIVITY_FACTOR;
}

/** Final calorie + macro targets for the user's goal. */
export function calculateTargets(metrics: BodyMetrics): MacroTargets {
  const calories = calculateTdee(metrics) * GOAL_CALORIE_MULTIPLIER[metrics.goal];

  const protein = metrics.weightKg * PROTEIN_G_PER_KG[metrics.goal];
  const fat = (calories * FAT_CALORIE_SHARE) / CALORIES_PER_G.fat;
  const carbs = Math.max(
    0,
    (calories - protein * CALORIES_PER_G.protein - fat * CALORIES_PER_G.fat) /
      CALORIES_PER_G.carbs,
  );

  return {
    target_calories: Math.round(calories),
    target_protein: Math.round(protein),
    target_carbs: Math.round(carbs),
    target_fat: Math.round(fat),
  };
}
