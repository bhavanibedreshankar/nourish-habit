import type { ActivityLevel, Goal, Sex } from '../types'

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary — desk job, little exercise',
  light: 'Lightly active — exercise 1–3 days/week',
  moderate: 'Moderately active — exercise 3–5 days/week',
  active: 'Active — exercise 6–7 days/week',
  very_active: 'Very active — hard training or physical job',
}

export const GOAL_LABELS: Record<Goal, string> = {
  lose: 'Lose weight',
  maintain: 'Maintain weight',
  gain: 'Gain weight / build muscle',
}

/** Mifflin-St Jeor basal metabolic rate, kcal/day. */
export function bmr(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  return sex === 'male' ? base + 5 : base - 161
}

export function tdee(
  sex: Sex,
  weightKg: number,
  heightCm: number,
  age: number,
  activity: ActivityLevel,
): number {
  return bmr(sex, weightKg, heightCm, age) * ACTIVITY_MULTIPLIERS[activity]
}

/**
 * Daily calorie target: TDEE adjusted for goal (-500 to lose, +350 to gain),
 * floored at safe minimums (1,200 kcal women / 1,500 kcal men).
 */
export function calorieTarget(
  sex: Sex,
  weightKg: number,
  heightCm: number,
  age: number,
  activity: ActivityLevel,
  goal: Goal,
): number {
  const maintenance = tdee(sex, weightKg, heightCm, age, activity)
  const adjusted =
    goal === 'lose' ? maintenance - 500 : goal === 'gain' ? maintenance + 350 : maintenance
  const floor = sex === 'male' ? 1500 : 1200
  return Math.round(Math.max(adjusted, floor) / 10) * 10
}

/** 30% protein / 40% carbs / 30% fat, in grams/day. */
export function macroTargets(calories: number): {
  protein: number
  carbs: number
  fat: number
} {
  return {
    protein: Math.round((calories * 0.3) / 4),
    carbs: Math.round((calories * 0.4) / 4),
    fat: Math.round((calories * 0.3) / 9),
  }
}

export function ftInToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * 2.54 * 10) / 10
}

export function lbToKg(lb: number): number {
  return Math.round(lb * 0.45359237 * 10) / 10
}
