import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db'
import type { Recipe } from '../../types'
import { Button, Card, EmptyState, Input, MacroPills, Segmented } from '../../components/ui'
import RecipeDetail from '../../components/RecipeDetail'
import { AddToPlanModal } from '../chat/ChatTab'

export default function ListsTab() {
  const [view, setView] = useState<'shopping' | 'wishlist'>('shopping')
  return (
    <div className="px-5 py-6 sm:px-6">
      <header className="mb-5">
        <h1 className="font-display text-2xl font-semibold text-ink-900">Lists</h1>
      </header>
      <div className="mb-5 max-w-xs">
        <Segmented
          options={[
            { value: 'shopping', label: 'Shopping' },
            { value: 'wishlist', label: 'Wishlist' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {view === 'shopping' ? <ShoppingList /> : <Wishlist />}
    </div>
  )
}

function ShoppingList() {
  const items = useLiveQuery(() => db.shopping.orderBy('addedAt').toArray(), []) ?? []
  const [draft, setDraft] = useState('')
  const doneCount = items.filter((i) => i.done).length

  const add = async () => {
    const clean = draft.trim()
    if (!clean) return
    await db.shopping.add({ name: clean, done: false, addedAt: Date.now() })
    setDraft('')
  }

  return (
    <div>
      <div className="mb-4 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="Add an item…"
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="17" cy="20" r="1.5" />
              <path d="M3 3h2l2.4 12.2a1.5 1.5 0 0 0 1.5 1.3h7.9a1.5 1.5 0 0 0 1.5-1.2L20 7H6" />
            </svg>
          }
          title="Nothing to buy"
          body="When a weekly plan needs an ingredient you don't have and you choose to buy it, it lands here. You can also add items yourself."
        />
      ) : (
        <>
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl bg-cream-50 px-4 py-3 shadow-soft"
              >
                <button
                  aria-label={item.done ? 'Mark as not bought' : 'Mark as bought'}
                  onClick={() => db.shopping.update(item.id!, { done: !item.done })}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors cursor-pointer ${
                    item.done ? 'border-forest-500 bg-forest-500' : 'border-cream-300 hover:border-forest-300'
                  }`}
                >
                  {item.done && (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fdfbf6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${item.done ? 'text-ink-300 line-through' : 'text-ink-900'}`}>
                    {item.name}
                  </p>
                  {item.note && <p className="truncate text-xs text-ink-500">{item.note}</p>}
                </div>
                <button
                  aria-label={`Delete ${item.name}`}
                  onClick={() => db.shopping.delete(item.id!)}
                  className="rounded-full p-1.5 text-ink-300 hover:bg-cream-200 hover:text-terra-500 cursor-pointer"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
          {doneCount > 0 && (
            <div className="mt-4 flex justify-center">
              <Button
                variant="ghost"
                onClick={async () => {
                  const done = items.filter((i) => i.done)
                  await db.shopping.bulkDelete(done.map((i) => i.id!))
                }}
              >
                Clear {doneCount} bought item{doneCount > 1 ? 's' : ''}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Wishlist() {
  const items = useLiveQuery(() => db.wishlist.orderBy('savedAt').reverse().toArray(), []) ?? []
  const [open, setOpen] = useState<{ id: number; recipe: Recipe } | null>(null)
  const [planTarget, setPlanTarget] = useState<Recipe | null>(null)

  return (
    <div>
      {items.length === 0 ? (
        <EmptyState
          icon={
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21c-4.5-3.5-8-6.6-8-10.2A4.6 4.6 0 0 1 8.5 6 5 5 0 0 1 12 7.7 5 5 0 0 1 15.5 6 4.6 4.6 0 0 1 20 10.8c0 3.6-3.5 6.7-8 10.2Z" />
            </svg>
          }
          title="No saved recipes yet"
          body="Recipes you save from the plan or the Discover chat live here, ready to slot into any week."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id} className="p-4" onClick={() => setOpen({ id: item.id!, recipe: item.recipe })}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-terra-500">
                {item.recipe.cuisine || 'Recipe'}
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-ink-900">
                {item.recipe.name}
              </h3>
              {item.recipe.description && (
                <p className="mt-1 line-clamp-2 text-sm text-ink-500">{item.recipe.description}</p>
              )}
              <div className="mt-2.5">
                <MacroPills
                  compact
                  calories={item.recipe.calories}
                  protein={item.recipe.protein}
                  carbs={item.recipe.carbs}
                  fat={item.recipe.fat}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <RecipeDetail
        recipe={open?.recipe ?? null}
        onClose={() => setOpen(null)}
        footer={
          open && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setPlanTarget(open.recipe)
                  setOpen(null)
                }}
              >
                + Add to plan
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  await db.wishlist.delete(open.id)
                  setOpen(null)
                }}
              >
                Remove
              </Button>
            </>
          )
        }
      />

      {planTarget && (
        <AddToPlanModal
          recipe={planTarget}
          onClose={() => setPlanTarget(null)}
          onAdded={() => setPlanTarget(null)}
        />
      )}
    </div>
  )
}
