import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db, { getLLMSettings, LLM_PRESETS } from '../../db'
import type { MealSlot, Profile, Recipe, WeekPlan } from '../../types'
import { addDays, dayName, mondayOf, shortDate, toISODate } from '../../lib/dates'
import { createProvider } from '../../llm/provider'
import {
  adaptRecipe,
  findMissingMains,
  generateWeekPlan,
  type MissingMain,
} from '../../llm/planner'
import { Button, Card, EmptyState, MacroPills, Modal, Spinner } from '../../components/ui'
import RecipeDetail from '../../components/RecipeDetail'
import { PantryEditor } from '../pantry/PantryTab'

const SLOT_ORDER: Record<MealSlot, number> = { breakfast: 0, lunch: 1, snack: 2, dinner: 3 }
const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snack: 'Snack',
  dinner: 'Dinner',
}

type FlowState =
  | { step: 'idle' }
  | { step: 'pantry-check'; weekStart: string }
  | { step: 'generating'; weekStart: string; dayIndex: number; dayLabel: string }
  | { step: 'resolve-missing'; plan: WeekPlan; missing: MissingMain[] }
  | { step: 'adapting'; total: number; done: number }
  | { step: 'error'; message: string }

export default function PlanTab({
  profile,
  goToProfile,
}: {
  profile: Profile
  goToProfile: () => void
}) {
  const plans = useLiveQuery(() => db.plans.orderBy('weekStart').toArray(), []) ?? []
  const llmSettings = useLiveQuery(() => getLLMSettings(), [])
  const [flow, setFlow] = useState<FlowState>({ step: 'idle' })
  const [selectedWeek, setSelectedWeek] = useState<string | null>(null)
  const [selectedDay, setSelectedDay] = useState<string>(toISODate(new Date()))
  const [openMeal, setOpenMeal] = useState<{ recipe: Recipe; dayIdx: number; mealIdx: number } | null>(null)
  const [confirmReplan, setConfirmReplan] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const thisMonday = mondayOf(new Date())
  const currentPlan = useMemo(() => {
    if (plans.length === 0) return null
    const wanted = selectedWeek ?? thisMonday
    return (
      plans.find((p) => p.weekStart === wanted) ??
      plans.find((p) => p.weekStart === thisMonday) ??
      plans[plans.length - 1]
    )
  }, [plans, selectedWeek, thisMonday])

  const llmReady =
    llmSettings &&
    (!LLM_PRESETS[llmSettings.preset]?.needsKey || llmSettings.apiKey.trim() !== '')

  const nextUnplannedWeek = plans.some((p) => p.weekStart === thisMonday)
    ? addDays(thisMonday, 7)
    : thisMonday
  const nextWeekAlreadyPlanned = plans.some((p) => p.weekStart === nextUnplannedWeek)

  const startPlanning = (weekStart: string) =>
    setFlow({ step: 'pantry-check', weekStart })

  const generate = async (weekStart: string) => {
    try {
      const settings = await getLLMSettings()
      const provider = createProvider(settings)
      const freshPantry = await db.pantry.toArray()
      abortRef.current = new AbortController()
      setFlow({ step: 'generating', weekStart, dayIndex: 0, dayLabel: 'Monday' })
      const plan = await generateWeekPlan(
        provider,
        profile,
        freshPantry,
        weekStart,
        (dayIndex, dayLabel) =>
          setFlow({ step: 'generating', weekStart, dayIndex, dayLabel }),
        abortRef.current.signal,
      )
      // Replace any existing plan for this week, then persist immediately so
      // nothing is lost even if the user bails out of the missing-items step.
      const id = await db.transaction('rw', db.plans, async () => {
        const existing = await db.plans.where('weekStart').equals(weekStart).toArray()
        await db.plans.bulkDelete(existing.map((p) => p.id!))
        return (await db.plans.add(plan as WeekPlan)) as number
      })
      const saved = { ...(plan as WeekPlan), id }
      setSelectedWeek(weekStart)
      setSelectedDay(weekStart)
      const missing = findMissingMains(saved.days, freshPantry)
      if (missing.length > 0) {
        setFlow({ step: 'resolve-missing', plan: saved, missing })
      } else {
        setFlow({ step: 'idle' })
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setFlow({ step: 'idle' })
      } else {
        setFlow({ step: 'error', message: e instanceof Error ? e.message : String(e) })
      }
    } finally {
      abortRef.current = null
    }
  }

  const resolveMissing = async (plan: WeekPlan, buy: MissingMain[], adapt: MissingMain[]) => {
    // Buys → shopping list
    for (const item of buy) {
      const already = await db.shopping
        .filter((s) => s.name.toLowerCase() === item.name.toLowerCase() && !s.done)
        .count()
      if (already === 0) {
        await db.shopping.add({
          name: item.name,
          note: `For ${item.uses[0].label}`,
          done: false,
          addedAt: Date.now(),
        })
      }
    }
    // Adaptations → group unavailable ingredients per meal, one LLM call each
    if (adapt.length > 0) {
      const byMeal = new Map<string, { dayIdx: number; mealIdx: number; unavailable: string[] }>()
      for (const item of adapt) {
        for (const use of item.uses) {
          const key = `${use.dayIndex}:${use.mealIndex}`
          const entry = byMeal.get(key) ?? {
            dayIdx: use.dayIndex,
            mealIdx: use.mealIndex,
            unavailable: [],
          }
          entry.unavailable.push(item.name)
          byMeal.set(key, entry)
        }
      }
      const jobs = [...byMeal.values()]
      setFlow({ step: 'adapting', total: jobs.length, done: 0 })
      try {
        const settings = await getLLMSettings()
        const provider = createProvider(settings)
        const freshPantry = await db.pantry.toArray()
        const days = structuredClone(plan.days)
        let done = 0
        for (const job of jobs) {
          const meal = days[job.dayIdx].meals[job.mealIdx]
          meal.recipe = await adaptRecipe(
            provider,
            meal.recipe,
            job.unavailable,
            freshPantry,
            profile,
          )
          done += 1
          setFlow({ step: 'adapting', total: jobs.length, done })
        }
        await db.plans.update(plan.id!, { days })
      } catch (e) {
        setFlow({ step: 'error', message: e instanceof Error ? e.message : String(e) })
        return
      }
    }
    setFlow({ step: 'idle' })
  }

  const saveToWishlist = async (recipe: Recipe) => {
    const dup = await db.wishlist
      .filter((w) => w.recipe.name.toLowerCase() === recipe.name.toLowerCase())
      .count()
    if (dup === 0) await db.wishlist.add({ recipe, savedAt: Date.now() })
  }

  // ---------- render ----------

  const planDays = currentPlan?.days ?? []
  const visibleDay =
    planDays.find((d) => d.date === selectedDay) ??
    planDays.find((d) => d.date === toISODate(new Date())) ??
    planDays[0]
  const dayCalories =
    visibleDay?.meals.reduce((sum, m) => sum + m.recipe.calories, 0) ?? 0

  return (
    <div className="px-5 py-6 sm:px-6">
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-900">
            {profile.name ? `${profile.name}'s week` : 'Your week'}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Target {profile.calorieTarget.toLocaleString()} kcal/day · your food, upgraded
          </p>
        </div>
        {currentPlan && !nextWeekAlreadyPlanned && (
          <Button variant="secondary" onClick={() => startPlanning(nextUnplannedWeek)}>
            Plan {nextUnplannedWeek === thisMonday ? 'this' : 'next'} week
          </Button>
        )}
      </header>

      {!llmReady && (
        <Card className="mb-5 border border-terra-200 bg-terra-100/50 p-4">
          <p className="text-sm leading-relaxed text-ink-700">
            <span className="font-semibold">Connect a free AI model to get started.</span>{' '}
            Nourish uses a free open-source model to write your plans and recipes.
          </p>
          <Button className="mt-3" onClick={goToProfile}>
            Set up AI model
          </Button>
        </Card>
      )}

      {plans.length === 0 ? (
        <EmptyState
          icon={
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="4" width="18" height="17" rx="3" />
              <path d="M3 9h18M8 2v4M16 2v4M8.5 14h3M8.5 17.5h7" />
            </svg>
          }
          title="No plan yet"
          body="Generate a week of meals built from what you already eat — the same dishes, made healthier, hitting your calorie target."
          action={
            <Button disabled={!llmReady} onClick={() => startPlanning(thisMonday)}>
              Plan my week
            </Button>
          }
        />
      ) : (
        currentPlan && (
          <>
            {/* Week switcher (when multiple weeks exist) */}
            {plans.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {plans.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedWeek(p.weekStart)
                      setSelectedDay(p.weekStart)
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      p.weekStart === currentPlan.weekStart
                        ? 'bg-forest-600 text-cream-50'
                        : 'bg-cream-200 text-ink-500 hover:text-ink-700'
                    }`}
                  >
                    {shortDate(p.weekStart)} – {shortDate(addDays(p.weekStart, 6))}
                  </button>
                ))}
              </div>
            )}

            {/* Day selector */}
            <div className="-mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:-mx-6 sm:px-6">
              {planDays.map((d) => {
                const isToday = d.date === toISODate(new Date())
                const active = visibleDay?.date === d.date
                return (
                  <button
                    key={d.date}
                    onClick={() => setSelectedDay(d.date)}
                    className={`flex min-w-[52px] flex-col items-center rounded-2xl px-3 py-2.5 transition-colors cursor-pointer ${
                      active ? 'bg-forest-600 text-cream-50 shadow-soft' : 'bg-cream-50 text-ink-500 shadow-soft hover:text-ink-900'
                    }`}
                  >
                    <span className="text-[11px] font-bold uppercase">
                      {dayName(d.date).slice(0, 3)}
                    </span>
                    <span className={`text-sm font-semibold ${active ? '' : 'text-ink-900'}`}>
                      {d.date.slice(8)}
                    </span>
                    {isToday && (
                      <span className={`mt-0.5 h-1 w-1 rounded-full ${active ? 'bg-cream-50' : 'bg-terra-400'}`} />
                    )}
                  </button>
                )
              })}
            </div>

            {/* Day summary */}
            {visibleDay && (
              <>
                <div className="mb-4 rounded-2xl bg-cream-50 p-4 shadow-soft">
                  <div className="flex items-baseline justify-between">
                    <p className="text-sm font-semibold text-ink-700">
                      {dayName(visibleDay.date)} · {visibleDay.meals.length} meals
                    </p>
                    <p className="text-sm text-ink-500">
                      <span className="font-bold text-forest-700">{dayCalories.toLocaleString()}</span>
                      {' / '}
                      {profile.calorieTarget.toLocaleString()} kcal
                    </p>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-cream-200">
                    <div
                      className="h-full rounded-full bg-forest-400 transition-all"
                      style={{ width: `${Math.min(100, (dayCalories / profile.calorieTarget) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {[...visibleDay.meals]
                    .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot])
                    .map((meal) => {
                      const dayIdx = planDays.findIndex((d) => d.date === visibleDay.date)
                      const mealIdx = visibleDay.meals.indexOf(meal)
                      return (
                        <Card
                          key={`${meal.slot}-${mealIdx}`}
                          className="p-4"
                          onClick={() => setOpenMeal({ recipe: meal.recipe, dayIdx, mealIdx })}
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-terra-500">
                            {SLOT_LABELS[meal.slot]}
                            {meal.recipe.cuisine ? ` · ${meal.recipe.cuisine}` : ''}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink-900">
                            {meal.recipe.name}
                          </h3>
                          {meal.recipe.description && (
                            <p className="mt-1 line-clamp-2 text-sm text-ink-500">
                              {meal.recipe.description}
                            </p>
                          )}
                          <div className="mt-2.5">
                            <MacroPills
                              compact
                              calories={meal.recipe.calories}
                              protein={meal.recipe.protein}
                              carbs={meal.recipe.carbs}
                              fat={meal.recipe.fat}
                            />
                          </div>
                        </Card>
                      )
                    })}
                </div>

                <div className="mt-6 flex justify-center">
                  <Button variant="ghost" disabled={!llmReady} onClick={() => setConfirmReplan(true)}>
                    Re-plan this week
                  </Button>
                </div>
              </>
            )}
          </>
        )
      )}

      {/* ---- Flow modals ---- */}

      <Modal
        open={flow.step === 'pantry-check'}
        onClose={() => setFlow({ step: 'idle' })}
        title="First — is your pantry up to date?"
        wide
      >
        {flow.step === 'pantry-check' && (
          <div>
            <p className="mb-4 text-sm leading-relaxed text-ink-500">
              Your plan cooks from what you have. Add anything new you bought and
              remove what you've used up, then generate.
            </p>
            <div className="max-h-[45vh] overflow-y-auto pr-1">
              <PantryEditor compact />
            </div>
            <div className="mt-5 flex gap-2">
              <Button className="flex-1" onClick={() => generate(flow.weekStart)}>
                Pantry's current — build my week
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={flow.step === 'generating'}>
        {flow.step === 'generating' && (
          <div className="flex flex-col items-center py-6 text-center">
            <Spinner className="mb-4 h-8 w-8 text-forest-500" />
            <h3 className="font-display text-xl font-semibold text-ink-900">
              Planning {flow.dayLabel}…
            </h3>
            <p className="mt-1.5 text-sm text-ink-500">
              Upgrading your everyday meals. This takes a minute or so.
            </p>
            <div className="mt-5 flex w-full max-w-xs gap-1.5">
              {Array.from({ length: 7 }, (_, i) => (
                <div
                  key={i}
                  className={`h-1.5 flex-1 rounded-full ${
                    i < flow.dayIndex
                      ? 'bg-forest-500'
                      : i === flow.dayIndex
                        ? 'animate-pulse bg-forest-300'
                        : 'bg-cream-200'
                  }`}
                />
              ))}
            </div>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </Button>
          </div>
        )}
      </Modal>

      {flow.step === 'resolve-missing' && (
        <MissingIngredientsModal
          missing={flow.missing}
          onDone={(buy, adapt) => resolveMissing(flow.plan, buy, adapt)}
        />
      )}

      <Modal open={flow.step === 'adapting'}>
        {flow.step === 'adapting' && (
          <div className="flex flex-col items-center py-6 text-center">
            <Spinner className="mb-4 h-8 w-8 text-forest-500" />
            <h3 className="font-display text-xl font-semibold text-ink-900">
              Adapting recipes to your pantry…
            </h3>
            <p className="mt-1.5 text-sm text-ink-500">
              {flow.done} of {flow.total} done
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={flow.step === 'error'}
        onClose={() => setFlow({ step: 'idle' })}
        title="Something went wrong"
      >
        {flow.step === 'error' && (
          <div>
            <p className="text-sm leading-relaxed text-ink-700">{flow.message}</p>
            <Button className="mt-4 w-full" onClick={() => setFlow({ step: 'idle' })}>
              OK
            </Button>
          </div>
        )}
      </Modal>

      <Modal
        open={confirmReplan}
        onClose={() => setConfirmReplan(false)}
        title="Re-plan this week?"
      >
        <p className="text-sm leading-relaxed text-ink-700">
          This replaces the current week's plan with a fresh one. Your pantry,
          shopping list and wishlist are untouched.
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmReplan(false)}>
            Keep it
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              setConfirmReplan(false)
              if (currentPlan) startPlanning(currentPlan.weekStart)
            }}
          >
            Re-plan
          </Button>
        </div>
      </Modal>

      <RecipeDetail
        recipe={openMeal?.recipe ?? null}
        onClose={() => setOpenMeal(null)}
        footer={
          openMeal && (
            <Button
              variant="secondary"
              onClick={() => {
                saveToWishlist(openMeal.recipe)
                setOpenMeal(null)
              }}
            >
              ♡ Save to wishlist
            </Button>
          )
        }
      />
    </div>
  )
}

function MissingIngredientsModal({
  missing,
  onDone,
}: {
  missing: MissingMain[]
  onDone: (buy: MissingMain[], adapt: MissingMain[]) => void
}) {
  const [choices, setChoices] = useState<Record<string, 'buy' | 'adapt'>>(
    Object.fromEntries(missing.map((m) => [m.name, 'buy'])),
  )
  return (
    <Modal open title="A few ingredients you don't have" wide>
      <p className="mb-4 text-sm leading-relaxed text-ink-500">
        The plan uses these main ingredients that aren't in your pantry. Happy to
        buy them, or should we adapt the recipes to what you have?
      </p>
      <div className="space-y-3">
        {missing.map((m) => (
          <div key={m.name} className="rounded-xl border border-cream-300 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink-900">{m.name}</p>
                <p className="mt-0.5 truncate text-xs text-ink-500">
                  {m.uses.length === 1
                    ? m.uses[0].label
                    : `Used in ${m.uses.length} meals`}
                </p>
              </div>
              <div className="flex shrink-0 rounded-lg bg-cream-200 p-0.5">
                {(['buy', 'adapt'] as const).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setChoices((c) => ({ ...c, [m.name]: opt }))}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      choices[m.name] === opt
                        ? 'bg-cream-50 text-forest-700 shadow-soft'
                        : 'text-ink-500'
                    }`}
                  >
                    {opt === 'buy' ? "I'll buy it" : 'Adapt'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
      <Button
        className="mt-5 w-full"
        onClick={() =>
          onDone(
            missing.filter((m) => choices[m.name] === 'buy'),
            missing.filter((m) => choices[m.name] === 'adapt'),
          )
        }
      >
        Done
      </Button>
    </Modal>
  )
}
