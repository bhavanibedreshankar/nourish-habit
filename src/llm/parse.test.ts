import { describe, expect, it } from 'vitest'
import { extractJson, validateDayMeals, validateRecipe } from './parse'
import { findMissingMains, ingredientMatchesPantry } from './planner'
import { splitRecipe } from '../features/chat/ChatTab'
import type { DayPlan, PantryItem, Recipe } from '../types'

const recipeJson = {
  name: 'Ragi Dosa',
  cuisine: 'South Indian',
  description: 'Crisp finger-millet dosa.',
  healthySwap: 'Ragi replaces refined rice batter; pan uses 1 tsp oil.',
  servings: 2,
  calories: 280,
  protein: 9,
  carbs: 48,
  fat: 6,
  ingredients: [
    { item: 'Ragi flour', quantity: '1 cup', main: false },
    { item: 'Onion', quantity: '1, chopped', main: true },
  ],
  steps: ['Mix batter.', 'Cook on hot tawa.'],
}

describe('extractJson', () => {
  it('parses bare JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 })
  })

  it('parses fenced JSON with surrounding prose', () => {
    const text = 'Here you go!\n```json\n{"a": [1,2]}\n```\nEnjoy.'
    expect(extractJson(text)).toEqual({ a: [1, 2] })
  })

  it('parses JSON embedded in prose without fences', () => {
    const text = `Sure thing: ${JSON.stringify(recipeJson)} — hope you like it`
    expect(extractJson(text)).toMatchObject({ name: 'Ragi Dosa' })
  })

  it('handles braces inside strings', () => {
    expect(extractJson('{"s": "a } b { c"}')).toEqual({ s: 'a } b { c' })
  })

  it('throws when no JSON present', () => {
    expect(() => extractJson('no json here')).toThrow()
  })
})

describe('validateRecipe', () => {
  it('accepts a full recipe and coerces numerics', () => {
    const r = validateRecipe({ ...recipeJson, calories: '280' })
    expect(r.calories).toBe(280)
    expect(r.ingredients[1].main).toBe(true)
  })

  it('rejects a recipe without steps', () => {
    expect(() => validateRecipe({ ...recipeJson, steps: [] })).toThrow(/steps/)
  })

  it('rejects a recipe missing calories', () => {
    const { calories: _omitted, ...rest } = recipeJson
    expect(() => validateRecipe(rest)).toThrow(/calories/)
  })
})

describe('validateDayMeals', () => {
  const fullDay = {
    meals: [
      { slot: 'breakfast', recipe: recipeJson },
      { slot: 'lunch', recipe: recipeJson },
      { slot: 'dinner', recipe: recipeJson },
      { slot: 'snack', recipe: recipeJson },
    ],
  }

  it('accepts a complete day', () => {
    expect(validateDayMeals(fullDay)).toHaveLength(4)
  })

  it('rejects invalid slots', () => {
    const bad = { meals: [{ slot: 'brunch', recipe: recipeJson }] }
    expect(() => validateDayMeals(bad)).toThrow(/slot/)
  })

  it('rejects an incomplete day (missing dinner)', () => {
    const partial = { meals: fullDay.meals.slice(0, 2) }
    expect(() => validateDayMeals(partial)).toThrow(/dinner/)
  })

  it('rejects duplicate slots', () => {
    const dup = { meals: [...fullDay.meals, { slot: 'lunch', recipe: recipeJson }] }
    expect(() => validateDayMeals(dup)).toThrow(/lunch/)
  })
})

describe('pantry matching', () => {
  const pantry: PantryItem[] = [
    { name: 'Chicken', category: 'protein', addedAt: 0 },
    { name: 'toor dal', category: 'pulse', addedAt: 0 },
  ]

  it('matches loosely in both directions', () => {
    expect(ingredientMatchesPantry('chicken breast', pantry)).toBe(true)
    expect(ingredientMatchesPantry('Toor Dal (split pigeon peas)', pantry)).toBe(true)
    expect(ingredientMatchesPantry('paneer', pantry)).toBe(false)
  })

  it('collects missing mains across days, deduplicated', () => {
    const recipe: Recipe = validateRecipe(recipeJson)
    const paneerMeal = {
      slot: 'dinner' as const,
      recipe: {
        ...recipe,
        ingredients: [{ item: 'Paneer', quantity: '200g', main: true }],
        name: 'Paneer Bhurji',
      },
    }
    const days: DayPlan[] = [
      { date: '2026-07-20', meals: [paneerMeal] },
      { date: '2026-07-21', meals: [{ ...paneerMeal, slot: 'lunch' as const }] },
    ]
    const missing = findMissingMains(days, pantry)
    expect(missing).toHaveLength(1)
    expect(missing[0].name).toBe('Paneer')
    expect(missing[0].uses).toHaveLength(2)
  })
})

describe('chat recipe splitting', () => {
  it('extracts recipe block and prose', () => {
    const content = `How about this?\n\n\`\`\`recipe\n${JSON.stringify(recipeJson)}\n\`\`\``
    const { prose, recipe } = splitRecipe(content)
    expect(prose).toBe('How about this?')
    expect(recipe?.name).toBe('Ragi Dosa')
  })

  it('returns prose only when no recipe block', () => {
    const { prose, recipe } = splitRecipe('What cuisine are you in the mood for?')
    expect(recipe).toBeNull()
    expect(prose).toContain('cuisine')
  })
})
