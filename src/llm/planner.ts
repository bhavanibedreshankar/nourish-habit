import type {
  DayPlan,
  PantryItem,
  Profile,
  Recipe,
  WeekPlan,
} from '../types'
import { addDays, dayName } from '../lib/dates'
import { extractJson, validateDayMeals, validateRecipe } from './parse'
import { adaptRecipePrompt, dayPlanPrompt, PLANNER_SYSTEM } from './prompts'
import { LLMError, type LLMProvider } from './provider'

export async function generateWeekPlan(
  provider: LLMProvider,
  profile: Profile,
  pantry: PantryItem[],
  weekStart: string,
  onProgress: (dayIndex: number, label: string) => void,
  signal?: AbortSignal,
): Promise<Omit<WeekPlan, 'id'>> {
  const days: DayPlan[] = []
  const usedMealNames: string[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i)
    onProgress(i, dayName(date))
    const meals = await withOneRetry(async () => {
      const raw = await provider.chat(
        [
          { role: 'system', content: PLANNER_SYSTEM },
          {
            role: 'user',
            content: dayPlanPrompt(profile, pantry, date, usedMealNames),
          },
        ],
        { temperature: 0.6, signal },
      )
      return validateDayMeals(extractJson(raw))
    })
    usedMealNames.push(...meals.map((m) => m.recipe.name))
    days.push({ date, meals })
  }
  return { weekStart, days, createdAt: Date.now() }
}

async function withOneRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    // Bad key / rate limit won't get better on an immediate retry.
    if (e instanceof LLMError && [401, 403, 429].includes(e.status ?? 0)) throw e
    return await fn()
  }
}

export async function adaptRecipe(
  provider: LLMProvider,
  recipe: Recipe,
  unavailable: string[],
  pantry: PantryItem[],
  profile: Profile,
  signal?: AbortSignal,
): Promise<Recipe> {
  return withOneRetry(async () => {
    const raw = await provider.chat(
      [
        { role: 'system', content: PLANNER_SYSTEM },
        {
          role: 'user',
          content: adaptRecipePrompt(recipe, unavailable, pantry, profile),
        },
      ],
      { temperature: 0.5, signal },
    )
    return validateRecipe(extractJson(raw))
  })
}

export interface MissingMain {
  /** display name of the missing ingredient (first occurrence's casing) */
  name: string
  /** where it is used: indexes into plan.days / day.meals */
  uses: { dayIndex: number; mealIndex: number; label: string }[]
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Loose match: pantry "chicken" covers "chicken breast", and vice versa. */
export function ingredientMatchesPantry(
  ingredient: string,
  pantry: PantryItem[],
): boolean {
  const ing = normalize(ingredient)
  if (ing === '') return true
  return pantry.some((p) => {
    const pn = normalize(p.name)
    if (pn === '') return false
    return ing.includes(pn) || pn.includes(ing)
  })
}

/** Collect main ingredients used by the plan that aren't in the pantry. */
export function findMissingMains(
  days: DayPlan[],
  pantry: PantryItem[],
): MissingMain[] {
  const missing = new Map<string, MissingMain>()
  days.forEach((day, dayIndex) => {
    day.meals.forEach((meal, mealIndex) => {
      for (const ing of meal.recipe.ingredients) {
        if (!ing.main) continue
        if (ingredientMatchesPantry(ing.item, pantry)) continue
        const key = normalize(ing.item)
        const label = `${dayName(day.date)} ${meal.slot} — ${meal.recipe.name}`
        const entry = missing.get(key)
        if (entry) {
          entry.uses.push({ dayIndex, mealIndex, label })
        } else {
          missing.set(key, {
            name: ing.item,
            uses: [{ dayIndex, mealIndex, label }],
          })
        }
      }
    })
  })
  return [...missing.values()]
}
