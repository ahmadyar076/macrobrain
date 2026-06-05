/**
 * Application-level types mirroring the Supabase / PostgreSQL schema defined in
 * the architecture plan. The actual tables + RLS policies are created in the
 * "Database Schema" step (before Phase 1). These types let the app stay
 * strongly typed in the meantime.
 */

export type GoalType = "fat_loss" | "muscle_building";

export type Sex = "male" | "female";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

/**
 * Table: profiles
 *
 * Fields are nullable until the user completes onboarding (the signup trigger
 * inserts a stub row with only `id` set).
 */
export interface Profile {
  id: string; // uuid, references auth.users
  goal_type: GoalType | null;
  // Raw metrics captured during onboarding (added in migration 0002)
  weight_kg: number | null;
  height_cm: number | null;
  age: number | null;
  sex: Sex | null;
  // Calculated targets
  target_calories: number | null;
  target_protein: number | null;
  target_carbs: number | null;
  target_fat: number | null;
  updated_at: string; // ISO timestamp
}

/** Table: food_logs */
export interface FoodLog {
  id: string; // uuid, primary key
  user_id: string; // uuid, references profiles.id
  food_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  meal_type: MealType;
  consumed_at: string; // timestamptz — exact logging time
}
