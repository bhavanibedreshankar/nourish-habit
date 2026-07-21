import type { Ingredient, MealSlot, PlannedMeal, Recipe } from '../types'

/**
 * Pull the first JSON object/array out of model output that may be wrapped in
 * prose or markdown fences.
 */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json|recipe)?\s*([\s\S]*?)```/)
  const candidate = fenced ? fenced[1] : text
  const start = candidate.search(/[{[]/)
  if (start === -1) throw new Error('No JSON found in model output.')
  const open = candidate[start]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === open) depth++
    else if (ch === close) {
      depth--
      if (depth === 0) {
        return JSON.parse(candidate.slice(start, i + 1))
      }
    }
  }
  throw new Error('Unbalanced JSON in model output.')
}

function asNumber(v: unknown, field: string): number {
  const n = typeof v === 'string' ? parseFloat(v) : (v as number)
  if (typeof n !== 'number' || !isFinite(n)) {
    throw new Error(`Recipe field "${field}" is not a number.`)
  }
  return Math.round(n)
}

function asString(v: unknown, field: string): string {
  if (typeof v !== 'string' || v.trim() === '') {
    throw new Error(`Recipe field "${field}" is missing.`)
  }
  return v.trim()
}

export function validateRecipe(raw: unknown): Recipe {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Recipe is not an object.')
  }
  const r = raw as Record<string, unknown>
  const ingredientsRaw = r.ingredients
  if (!Array.isArray(ingredientsRaw) || ingredientsRaw.length === 0) {
    throw new Error('Recipe has no ingredients.')
  }
  const ingredients: Ingredient[] = ingredientsRaw.map((ing, i) => {
    const o = (typeof ing === 'object' && ing !== null ? ing : {}) as Record<
      string,
      unknown
    >
    return {
      item: asString(o.item ?? o.name, `ingredients[${i}].item`),
      quantity: typeof o.quantity === 'string' ? o.quantity : '',
      main: Boolean(o.main),
    }
  })
  const stepsRaw = r.steps
  if (!Array.isArray(stepsRaw) || stepsRaw.length === 0) {
    throw new Error('Recipe has no steps.')
  }
  const steps = stepsRaw.map((s, i) => asString(s, `steps[${i}]`))
  return {
    name: asString(r.name, 'name'),
    cuisine: typeof r.cuisine === 'string' ? r.cuisine : '',
    description: typeof r.description === 'string' ? r.description : '',
    healthySwap: typeof r.healthySwap === 'string' ? r.healthySwap : undefined,
    servings: Math.max(1, asNumber(r.servings ?? 1, 'servings')),
    calories: asNumber(r.calories, 'calories'),
    protein: asNumber(r.protein, 'protein'),
    carbs: asNumber(r.carbs, 'carbs'),
    fat: asNumber(r.fat, 'fat'),
    ingredients,
    steps,
  }
}

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']

/**
 * Validate a model response of shape { meals: [{ slot, recipe }] }.
 * Requires breakfast, lunch and dinner exactly once; at most one snack.
 */
export function validateDayMeals(raw: unknown): PlannedMeal[] {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Day plan is not an object.')
  }
  const mealsRaw = (raw as Record<string, unknown>).meals
  if (!Array.isArray(mealsRaw) || mealsRaw.length === 0) {
    throw new Error('Day plan has no meals.')
  }
  const meals = mealsRaw.map((m, i) => {
    const o = (typeof m === 'object' && m !== null ? m : {}) as Record<
      string,
      unknown
    >
    const slot = o.slot as MealSlot
    if (!SLOTS.includes(slot)) {
      throw new Error(`meals[${i}] has invalid slot "${String(o.slot)}".`)
    }
    return { slot, recipe: validateRecipe(o.recipe) }
  })
  for (const required of ['breakfast', 'lunch', 'dinner'] as MealSlot[]) {
    if (meals.filter((m) => m.slot === required).length !== 1) {
      throw new Error(`Day plan must have exactly one ${required}.`)
    }
  }
  if (meals.filter((m) => m.slot === 'snack').length > 1) {
    throw new Error('Day plan has more than one snack.')
  }
  return meals
}
