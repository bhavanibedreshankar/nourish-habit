export type Sex = 'male' | 'female'
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active'
export type Goal = 'lose' | 'maintain' | 'gain'
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface Habits {
  breakfast: string
  lunch: string
  dinner: string
  snacks: string
}

export interface Profile {
  id: 'me'
  name: string
  age: number
  sex: Sex
  heightCm: number
  weightKg: number
  activityLevel: ActivityLevel
  goal: Goal
  restrictions: string[]
  cuisines: string[]
  habits: Habits
  calorieTarget: number
  createdAt: number
  updatedAt: number
}

export interface Ingredient {
  item: string
  quantity: string
  /** true for main ingredients: vegetables, meat/protein, pulses/legumes */
  main?: boolean
}

export interface Recipe {
  name: string
  cuisine: string
  description: string
  /** what makes this version healthier than the habitual one */
  healthySwap?: string
  servings: number
  calories: number
  protein: number
  carbs: number
  fat: number
  ingredients: Ingredient[]
  steps: string[]
}

export interface PlannedMeal {
  slot: MealSlot
  recipe: Recipe
}

export interface DayPlan {
  /** ISO date, e.g. 2026-07-20 */
  date: string
  meals: PlannedMeal[]
}

export interface WeekPlan {
  id?: number
  /** ISO date of the Monday this week starts on */
  weekStart: string
  days: DayPlan[]
  createdAt: number
}

export type PantryCategory = 'vegetable' | 'protein' | 'pulse' | 'other'

export interface PantryItem {
  id?: number
  name: string
  category: PantryCategory
  addedAt: number
}

export interface ShoppingItem {
  id?: number
  name: string
  note?: string
  done: boolean
  addedAt: number
}

export interface WishlistItem {
  id?: number
  recipe: Recipe
  savedAt: number
}

export interface ChatMessage {
  id?: number
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export type LLMPreset = 'groq' | 'openrouter' | 'ollama' | 'custom'

export interface LLMSettings {
  preset: LLMPreset
  baseUrl: string
  apiKey: string
  model: string
}
