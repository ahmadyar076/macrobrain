/** A normalized food search result (per-100g macros) from OpenFoodFacts. */
export interface FoodResult {
  id: string;
  name: string;
  brand?: string;
  per100g: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  /** Suggested serving size in grams, when OpenFoodFacts provides it. */
  servingSize?: number;
}

export interface FoodSearchResponse {
  foods: FoodResult[];
  error?: string;
}
