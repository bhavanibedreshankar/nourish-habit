import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db, { getLLMSettings, LLM_PRESETS } from '../../db'
import type { MealSlot, Profile, Recipe } from '../../types'
import { createProvider, type ChatMsg } from '../../llm/provider'
import { chatSystemPrompt } from '../../llm/prompts'
import { extractJson, validateRecipe } from '../../llm/parse'
import { Button, Card, MacroPills, Modal } from '../../components/ui'
import RecipeDetail from '../../components/RecipeDetail'
import { dayName, shortDate } from '../../lib/dates'

const STARTERS = [
  'A lighter version of my usual evening snacks',
  'High-protein South Indian breakfast ideas',
  'Something quick with what’s in my pantry',
  'A healthy dessert I can actually make',
]

/** Split an assistant message into prose and an optional recipe. */
export function splitRecipe(content: string): { prose: string; recipe: Recipe | null } {
  const match = content.match(/```(?:recipe|json)?\s*\n?([\s\S]*?)(?:```|$)/)
  if (!match) return { prose: content.trim(), recipe: null }
  const prose = content.replace(match[0], '').trim()
  try {
    return { prose, recipe: validateRecipe(extractJson(match[1])) }
  } catch {
    return { prose: content.trim(), recipe: null }
  }
}

export default function ChatTab({
  profile,
  goToProfile,
}: {
  profile: Profile
  goToProfile: () => void
}) {
  const messages = useLiveQuery(() => db.chat.orderBy('createdAt').toArray(), []) ?? []
  const llmSettings = useLiveQuery(() => getLLMSettings(), [])
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openRecipe, setOpenRecipe] = useState<Recipe | null>(null)
  const [planTarget, setPlanTarget] = useState<Recipe | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const llmReady =
    llmSettings &&
    (!LLM_PRESETS[llmSettings.preset]?.needsKey || llmSettings.apiKey.trim() !== '')

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, streaming])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toast])

  const send = async (text: string) => {
    const clean = text.trim()
    if (!clean || busy) return
    setInput('')
    setError(null)
    setBusy(true)
    await db.chat.add({ role: 'user', content: clean, createdAt: Date.now() })
    try {
      const settings = await getLLMSettings()
      const provider = createProvider(settings)
      const pantry = await db.pantry.toArray()
      const history = await db.chat.orderBy('createdAt').toArray()
      const context: ChatMsg[] = [
        { role: 'system', content: chatSystemPrompt(profile, pantry) },
        ...history.slice(-16).map((m) => ({ role: m.role, content: m.content })),
      ]
      abortRef.current = new AbortController()
      setStreaming('')
      let acc = ''
      const full = await provider.chat(context, {
        signal: abortRef.current.signal,
        onToken: (t) => {
          acc += t
          setStreaming(acc)
        },
      })
      await db.chat.add({ role: 'assistant', content: full, createdAt: Date.now() })
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setStreaming(null)
      setBusy(false)
      abortRef.current = null
    }
  }

  const saveToWishlist = async (recipe: Recipe) => {
    const dup = await db.wishlist
      .filter((w) => w.recipe.name.toLowerCase() === recipe.name.toLowerCase())
      .count()
    if (dup === 0) await db.wishlist.add({ recipe, savedAt: Date.now() })
    setToast(dup === 0 ? 'Saved to wishlist' : 'Already on your wishlist')
  }

  return (
    <div className="flex h-[calc(100dvh-6rem)] flex-col sm:h-[calc(100dvh-8.5rem)]">
      <header className="flex items-center justify-between px-5 pt-6 pb-3 sm:px-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink-900">Discover</h1>
          <p className="mt-0.5 text-sm text-ink-500">
            Describe a craving — we'll shape it into something healthy.
          </p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" onClick={() => setConfirmClear(true)}>
            Clear
          </Button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto px-5 sm:px-6">
        {!llmReady && (
          <Card className="mb-4 border border-terra-200 bg-terra-100/50 p-4">
            <p className="text-sm leading-relaxed text-ink-700">
              <span className="font-semibold">Connect a free AI model first.</span>{' '}
              The recipe assistant runs on a free open-source model.
            </p>
            <Button className="mt-3" onClick={goToProfile}>
              Set up AI model
            </Button>
          </Card>
        )}

        {messages.length === 0 && streaming === null && llmReady && (
          <div className="flex flex-col items-center py-10 text-center animate-fade-up">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-forest-50 text-forest-500">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a8 8 0 0 1-8 8H4l2.5-2.5A8 8 0 1 1 21 12Z" />
                <path d="M9 11h6M9 14.5h3.5" />
              </svg>
            </div>
            <h3 className="font-display text-lg font-semibold text-ink-900">
              What are you in the mood for?
            </h3>
            <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-500">
              Ask for anything, then refine it — "less oil", "make it South
              Indian", "I don't have paneer".
            </p>
            <div className="mt-5 flex max-w-sm flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-cream-300 bg-cream-50 px-3.5 py-2 text-xs font-medium text-ink-700 hover:border-forest-300 cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4 pb-4">
          {messages.map((m) => {
            if (m.role === 'user') {
              return (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl rounded-br-md bg-forest-600 px-4 py-2.5 text-sm leading-relaxed text-cream-50">
                    {m.content}
                  </div>
                </div>
              )
            }
            const { prose, recipe } = splitRecipe(m.content)
            return (
              <div key={m.id} className="flex flex-col items-start gap-2.5">
                {prose && (
                  <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-cream-50 px-4 py-2.5 text-sm leading-relaxed text-ink-900 shadow-soft whitespace-pre-wrap">
                    {prose}
                  </div>
                )}
                {recipe && (
                  <Card className="w-full max-w-[85%] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-terra-500">
                      {recipe.cuisine || 'Recipe'}
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-semibold text-ink-900">
                      {recipe.name}
                    </h3>
                    <div className="mt-2">
                      <MacroPills
                        compact
                        calories={recipe.calories}
                        protein={recipe.protein}
                        carbs={recipe.carbs}
                        fat={recipe.fat}
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => setOpenRecipe(recipe)}>
                        View recipe
                      </Button>
                      <Button variant="ghost" onClick={() => saveToWishlist(recipe)}>
                        ♡ Wishlist
                      </Button>
                      <Button variant="ghost" onClick={() => setPlanTarget(recipe)}>
                        + Add to plan
                      </Button>
                    </div>
                  </Card>
                )}
              </div>
            )
          })}

          {streaming !== null && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-cream-50 px-4 py-2.5 text-sm leading-relaxed text-ink-900 shadow-soft whitespace-pre-wrap">
                {streaming.length === 0 ? (
                  <span className="flex gap-1 py-1">
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-300" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-300" />
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-ink-300" />
                  </span>
                ) : (
                  splitRecipe(streaming).prose || 'Writing the recipe…'
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-terra-100 px-4 py-3 text-sm text-terra-700">
              {error}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-cream-200 bg-cream-100 px-5 py-3 sm:px-6">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            send(input)
          }}
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              }
            }}
            rows={1}
            placeholder={llmReady ? 'e.g. a lighter biryani for Sunday…' : 'Set up the AI model first'}
            disabled={!llmReady || busy}
            className="max-h-32 flex-1 resize-none rounded-2xl border border-cream-300 bg-cream-50 px-4 py-3 text-[15px] outline-none placeholder:text-ink-300 focus:border-forest-400 focus:ring-2 focus:ring-forest-100 disabled:opacity-50"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label="Stop"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink-700 text-cream-50 transition-colors hover:bg-ink-900 cursor-pointer"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!llmReady || !input.trim()}
              aria-label="Send"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-forest-600 text-cream-50 transition-colors hover:bg-forest-700 disabled:opacity-40 cursor-pointer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 14-7-4 7 4 7-14-7Z" />
              </svg>
            </button>
          )}
        </form>
      </div>

      {toast && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink-900 px-4 py-2 text-sm font-medium text-cream-50 shadow-lift animate-fade-up sm:bottom-10">
          {toast}
        </div>
      )}

      <RecipeDetail
        recipe={openRecipe}
        onClose={() => setOpenRecipe(null)}
        footer={
          openRecipe && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  saveToWishlist(openRecipe)
                  setOpenRecipe(null)
                }}
              >
                ♡ Save to wishlist
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPlanTarget(openRecipe)
                  setOpenRecipe(null)
                }}
              >
                + Add to plan
              </Button>
            </>
          )
        }
      />

      {planTarget && (
        <AddToPlanModal
          recipe={planTarget}
          onClose={() => setPlanTarget(null)}
          onAdded={() => {
            setPlanTarget(null)
            setToast('Added to your plan')
          }}
        />
      )}

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title="Clear conversation?">
        <p className="text-sm leading-relaxed text-ink-700">
          This deletes the chat history. Recipes you saved to the wishlist or plan stay.
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirmClear(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={async () => {
              await db.chat.clear()
              setConfirmClear(false)
            }}
          >
            Clear
          </Button>
        </div>
      </Modal>
    </div>
  )
}

export function AddToPlanModal({
  recipe,
  onClose,
  onAdded,
}: {
  recipe: Recipe
  onClose: () => void
  onAdded: () => void
}) {
  const plans = useLiveQuery(() => db.plans.orderBy('weekStart').toArray(), []) ?? []
  const [planId, setPlanId] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [slot, setSlot] = useState<MealSlot>('dinner')

  const plan = plans.find((p) => p.id === (planId ?? plans[plans.length - 1]?.id))

  const add = async () => {
    if (!plan || !date) return
    const days = structuredClone(plan.days)
    const day = days.find((d) => d.date === date)
    if (!day) return
    const existing = day.meals.findIndex((m) => m.slot === slot)
    if (existing >= 0) day.meals[existing] = { slot, recipe }
    else day.meals.push({ slot, recipe })
    await db.plans.update(plan.id!, { days })
    onAdded()
  }

  return (
    <Modal open onClose={onClose} title="Add to your plan">
      {plans.length === 0 ? (
        <p className="text-sm leading-relaxed text-ink-500">
          You don't have a weekly plan yet — generate one in the Plan tab first,
          or keep this recipe on your wishlist.
        </p>
      ) : (
        <div className="space-y-4">
          {plans.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {plans.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setPlanId(p.id!)
                    setDate(null)
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    plan?.id === p.id ? 'bg-forest-600 text-cream-50' : 'bg-cream-200 text-ink-500'
                  }`}
                >
                  Week of {shortDate(p.weekStart)}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-4 gap-1.5">
            {plan?.days.map((d) => (
              <button
                key={d.date}
                onClick={() => setDate(d.date)}
                className={`rounded-xl px-2 py-2 text-xs font-bold cursor-pointer ${
                  date === d.date
                    ? 'bg-forest-600 text-cream-50'
                    : 'bg-cream-200 text-ink-700 hover:bg-cream-300'
                }`}
              >
                {dayName(d.date).slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {(['breakfast', 'lunch', 'snack', 'dinner'] as MealSlot[]).map((s) => (
              <button
                key={s}
                onClick={() => setSlot(s)}
                className={`flex-1 rounded-xl px-2 py-2 text-xs font-bold capitalize cursor-pointer ${
                  slot === s
                    ? 'bg-forest-600 text-cream-50'
                    : 'bg-cream-200 text-ink-700 hover:bg-cream-300'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-500">
            If that slot already has a meal, this recipe replaces it.
          </p>
          <Button className="w-full" disabled={!date} onClick={add}>
            Add to plan
          </Button>
        </div>
      )}
    </Modal>
  )
}
