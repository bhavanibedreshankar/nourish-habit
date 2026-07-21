import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import db, { saveLLMSettings } from './db'
import { mondayOf } from './lib/dates'
import type { Profile } from './types'

const TEST_PROFILE: Profile = {
  id: 'me',
  name: 'Asha',
  age: 30,
  sex: 'male',
  heightCm: 180,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  restrictions: ['Vegetarian'],
  cuisines: ['South Indian', 'Italian'],
  habits: {
    breakfast: 'Idli with chutney',
    lunch: 'Rice, sambar, curd',
    dinner: 'Chapati with paneer curry',
    snacks: '',
  },
  calorieTarget: 2260,
  createdAt: 0,
  updatedAt: 0,
}

function recipeWith(name: string, mainItem: string) {
  return {
    name,
    cuisine: 'South Indian',
    description: `A lighter take on ${name}.`,
    healthySwap: 'Less oil, more vegetables.',
    servings: 1,
    calories: 500,
    protein: 25,
    carbs: 60,
    fat: 15,
    ingredients: [
      { item: mainItem, quantity: '150 g', main: true },
      { item: 'Turmeric', quantity: '1 tsp', main: false },
    ],
    steps: ['Prep everything.', 'Cook and serve.'],
  }
}

/** OpenAI-style non-streaming response body. */
function completion(content: string) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content } }] }),
  } as Response
}

/** OpenAI-style SSE stream response. */
function sseCompletion(chunks: string[]) {
  const encoder = new TextEncoder()
  const lines = [
    ...chunks.map(
      (c) => `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}\n\n`,
    ),
    'data: [DONE]\n\n',
  ]
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(line))
      controller.close()
    },
  })
  return { ok: true, status: 200, body } as unknown as Response
}

beforeEach(async () => {
  await db.open()
  await Promise.all([
    db.profile.clear(),
    db.pantry.clear(),
    db.plans.clear(),
    db.shopping.clear(),
    db.wishlist.clear(),
    db.chat.clear(),
    db.kv.clear(),
  ])
  await saveLLMSettings({
    preset: 'groq',
    baseUrl: 'https://mock.test/v1',
    apiKey: 'test-key',
    model: 'test-model',
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Find a button and wait until it is enabled (async settings queries gate some buttons). */
async function findEnabledButton(name: RegExp): Promise<HTMLButtonElement> {
  const btn = (await screen.findByRole('button', { name })) as HTMLButtonElement
  await waitFor(() => {
    if (btn.disabled) throw new Error('button still disabled')
  })
  return btn
}

describe('onboarding end to end', () => {
  it('collects inputs, shows the calorie target, and persists the profile', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: /get started/i }))

    // About you
    await user.type(screen.getByPlaceholderText('e.g. 29'), '30')
    await user.click(screen.getByRole('button', { name: 'Male' }))
    await user.type(screen.getByPlaceholderText('e.g. 165'), '180')
    await user.type(screen.getByPlaceholderText('e.g. 68'), '80')
    await user.click(screen.getByRole('button', { name: /continue/i }))

    // Goal + activity (defaults: lose, light → switch to moderate)
    await user.click(screen.getByRole('button', { name: /moderately active/i }))
    await user.click(screen.getByRole('button', { name: /continue/i }))

    // Restrictions — skip
    await user.click(screen.getByRole('button', { name: /skip — no restrictions/i }))

    // Cuisines
    await user.click(screen.getByRole('button', { name: 'South Indian' }))
    await user.click(screen.getByRole('button', { name: /continue/i }))

    // Habits
    await user.type(screen.getByPlaceholderText(/idli with chutney/i), 'Idli and chutney')
    await user.type(screen.getByPlaceholderText(/rice, sambar/i), 'Rice and sambar')
    await user.type(screen.getByPlaceholderText(/chapati with paneer/i), 'Chapati and dal')
    await user.click(screen.getByRole('button', { name: /continue/i }))

    // Target screen: male, 80kg, 180cm, 30y, moderate, lose → 2,260 kcal
    expect(await screen.findByText('2,260')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /start eating better/i }))

    // Lands in the app shell with the profile saved
    await screen.findAllByText(/plan/i)
    const profile = await db.profile.get('me')
    expect(profile?.calorieTarget).toBe(2260)
    expect(profile?.habits.breakfast).toBe('Idli and chutney')
    expect(profile?.cuisines).toEqual(['South Indian'])
  })
})

describe('weekly planning end to end', () => {
  it('reminds about pantry, generates 7 days, and routes missing mains to buy/adapt', async () => {
    await db.profile.put(TEST_PROFILE)
    await db.pantry.bulkAdd([
      { name: 'Onion', category: 'vegetable', addedAt: 1 },
      { name: 'Toor dal', category: 'pulse', addedAt: 2 },
    ])

    let day = 0
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body))
      const userMsg: string = payload.messages.at(-1).content
      if (userMsg.includes('Adapt this recipe')) {
        return completion(JSON.stringify(recipeWith('Dal Palak', 'Toor dal')))
      }
      day += 1
      return completion(
        JSON.stringify({
          meals: [
            { slot: 'breakfast', recipe: recipeWith(`Oats Idli ${day}`, 'Onion') },
            { slot: 'lunch', recipe: recipeWith(`Sambar Rice ${day}`, 'Toor dal') },
            { slot: 'dinner', recipe: recipeWith(`Paneer Curry ${day}`, 'Paneer') },
          ],
        }),
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    render(<App />)

    // Empty state → start planning
    await user.click(await findEnabledButton(/plan my week/i))

    // Pantry reminder fires first
    expect(
      await screen.findByText(/is your pantry up to date/i),
    ).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /build my week/i }))

    // Missing-mains dialog: Paneer used in 7 dinners, not in pantry
    const dialogTitle = await screen.findByText(/ingredients you don't have/i, undefined, {
      timeout: 5000,
    })
    expect(dialogTitle).toBeTruthy()
    expect(screen.getByText('Paneer')).toBeTruthy()
    expect(screen.getByText(/used in 7 meals/i)).toBeTruthy()

    // Choose "Adapt" for Paneer
    await user.click(screen.getByRole('button', { name: /adapt/i }))
    await user.click(screen.getByRole('button', { name: /^done$/i }))

    // 7 adapt calls (one per dinner) rewrite the recipe to Dal Palak
    await waitFor(
      async () => {
        const plans = await db.plans.toArray()
        expect(plans).toHaveLength(1)
        expect(plans[0].days).toHaveLength(7)
        expect(plans[0].days.every((d) => d.meals.length === 3)).toBe(true)
        expect(plans[0].days[0].meals[2].recipe.name).toBe('Dal Palak')
      },
      { timeout: 5000 },
    )

    // Nothing was marked to buy
    expect(await db.shopping.count()).toBe(0)

    // 7 day calls + 7 adapt calls
    expect(fetchMock).toHaveBeenCalledTimes(14)

    // Plan renders meal cards for the selected day
    expect((await screen.findAllByText(/oats idli/i)).length).toBeGreaterThan(0)
  })

  it('adds bought missing ingredients to the shopping list', async () => {
    await db.profile.put(TEST_PROFILE)
    await db.pantry.add({ name: 'Onion', category: 'vegetable', addedAt: 1 })

    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        completion(
          JSON.stringify({
            meals: [
              { slot: 'breakfast', recipe: recipeWith('Poha', 'Onion') },
              { slot: 'lunch', recipe: recipeWith('Veg Pulao', 'Onion') },
              { slot: 'dinner', recipe: recipeWith('Palak Paneer', 'Paneer') },
            ],
          }),
        ),
      ),
    )

    const user = userEvent.setup()
    render(<App />)
    await user.click(await findEnabledButton(/plan my week/i))
    await user.click(await screen.findByRole('button', { name: /build my week/i }))
    await screen.findByText(/ingredients you don't have/i, undefined, { timeout: 5000 })

    // Default choice is "I'll buy it"
    await user.click(screen.getByRole('button', { name: /^done$/i }))

    await waitFor(async () => {
      const shopping = await db.shopping.toArray()
      expect(shopping).toHaveLength(1)
      expect(shopping[0].name).toBe('Paneer')
      expect(shopping[0].done).toBe(false)
    })
  })
})

describe('chat recipe search end to end', () => {
  it('streams a reply, renders the recipe card, and saves to wishlist', async () => {
    await db.profile.put(TEST_PROFILE)

    const recipe = recipeWith('Ragi Dosa', 'Onion')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        sseCompletion([
          'Here is a crisp, low-oil take you will love.\n\n',
          '```recipe\n',
          JSON.stringify(recipe),
          '\n```',
        ]),
      ),
    )

    const user = userEvent.setup()
    render(<App />)

    await user.click((await screen.findAllByRole('button', { name: /discover/i }))[0])
    const box = await screen.findByPlaceholderText(/lighter biryani/i)
    await user.type(box, 'healthy dosa please')
    await user.click(screen.getByRole('button', { name: /send/i }))

    // Recipe card appears with actions
    expect(await screen.findByText('Ragi Dosa', undefined, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByText(/here is a crisp, low-oil take/i)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: /wishlist/i }))
    await waitFor(async () => {
      const wl = await db.wishlist.toArray()
      expect(wl).toHaveLength(1)
      expect(wl[0].recipe.name).toBe('Ragi Dosa')
    })

    // Multi-turn: history is persisted for the follow-up call
    const msgs = await db.chat.toArray()
    expect(msgs).toHaveLength(2)
    expect(msgs[0].role).toBe('user')
    expect(msgs[1].content).toContain('Ragi Dosa')
  })

  it('slots a wishlist recipe into an existing plan', async () => {
    await db.profile.put(TEST_PROFILE)
    const weekStart = mondayOf(new Date())
    const dinner = { slot: 'dinner' as const, recipe: recipeWith('Old Dinner', 'Onion') }
    await db.plans.add({
      weekStart,
      days: Array.from({ length: 7 }, (_, i) => {
        const d = new Date()
        d.setDate(d.getDate() - d.getDay() + 1 + i)
        return {
          date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
          meals: [dinner],
        }
      }),
      createdAt: Date.now(),
    })
    await db.wishlist.add({ recipe: recipeWith('Wishlist Special', 'Onion'), savedAt: 1 })

    const user = userEvent.setup()
    render(<App />)

    await user.click((await screen.findAllByRole('button', { name: /lists/i }))[0])
    await user.click(await screen.findByRole('button', { name: 'Wishlist' }))
    await user.click(await screen.findByText('Wishlist Special'))

    const detail = await screen.findByText(/why it's healthier/i)
    expect(detail).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /add to plan/i }))

    // Pick Monday + dinner slot
    const modal = await screen.findByText(/add to your plan/i)
    const dialog = modal.closest('div')!.parentElement!
    await user.click(within(dialog).getByRole('button', { name: /^mon$/i }))
    await user.click(within(dialog).getByRole('button', { name: /^dinner$/i }))
    await user.click(within(dialog).getByRole('button', { name: /^add to plan$/i }))

    await waitFor(async () => {
      const plans = await db.plans.toArray()
      const monday = plans[0].days[0]
      expect(monday.meals.find((m) => m.slot === 'dinner')?.recipe.name).toBe(
        'Wishlist Special',
      )
    })
  })
})
