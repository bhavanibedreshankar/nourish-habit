import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db from '../../db'
import { Button, Input } from '../../components/ui'
import type { PantryCategory } from '../../types'

const CATEGORIES: { id: PantryCategory; label: string; emoji: string }[] = [
  { id: 'vegetable', label: 'Vegetables', emoji: '🥬' },
  { id: 'protein', label: 'Meat, fish & protein', emoji: '🍗' },
  { id: 'pulse', label: 'Pulses & legumes', emoji: '🫘' },
  { id: 'other', label: 'Other mains', emoji: '🧺' },
]

const SUGGESTIONS: Record<PantryCategory, string[]> = {
  vegetable: ['Onion', 'Tomato', 'Spinach', 'Carrot', 'Capsicum', 'Cauliflower', 'Beans', 'Potato'],
  protein: ['Eggs', 'Chicken', 'Paneer', 'Tofu', 'Fish', 'Curd/Yogurt'],
  pulse: ['Toor dal', 'Moong dal', 'Chana dal', 'Chickpeas', 'Rajma', 'Masoor dal'],
  other: ['Mushroom', 'Sweet corn', 'Sweet potato'],
}

export function PantryEditor({ compact }: { compact?: boolean }) {
  const items = useLiveQuery(() => db.pantry.toArray(), []) ?? []
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const add = async (category: PantryCategory, name: string) => {
    const clean = name.trim()
    if (!clean) return
    const exists = items.some(
      (i) => i.name.toLowerCase() === clean.toLowerCase(),
    )
    if (!exists) {
      await db.pantry.add({ name: clean, category, addedAt: Date.now() })
    }
    setDrafts((d) => ({ ...d, [category]: '' }))
  }

  return (
    <div className="space-y-5">
      {CATEGORIES.map((cat) => {
        const catItems = items.filter((i) => i.category === cat.id)
        const suggestions = SUGGESTIONS[cat.id].filter(
          (s) => !items.some((i) => i.name.toLowerCase() === s.toLowerCase()),
        ).slice(0, compact ? 4 : 8)
        return (
          <div key={cat.id}>
            <h3 className="mb-2 text-sm font-bold text-ink-700">
              {cat.emoji} {cat.label}
            </h3>
            <div className="flex flex-wrap gap-2">
              {catItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-forest-100 py-1.5 pl-3.5 pr-2 text-sm font-medium text-forest-800"
                >
                  {item.name}
                  <button
                    aria-label={`Remove ${item.name}`}
                    onClick={() => db.pantry.delete(item.id!)}
                    className="rounded-full p-0.5 text-forest-500 hover:bg-forest-200 cursor-pointer"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </span>
              ))}
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => add(cat.id, s)}
                  className="rounded-full border border-dashed border-cream-300 px-3.5 py-1.5 text-sm text-ink-500 hover:border-forest-300 hover:text-forest-600 cursor-pointer"
                >
                  + {s}
                </button>
              ))}
            </div>
            <div className="mt-2 flex max-w-xs gap-2">
              <Input
                value={drafts[cat.id] ?? ''}
                onChange={(e) => setDrafts((d) => ({ ...d, [cat.id]: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && add(cat.id, drafts[cat.id] ?? '')}
                placeholder="Add your own…"
              />
              <Button
                variant="secondary"
                disabled={!(drafts[cat.id] ?? '').trim()}
                onClick={() => add(cat.id, drafts[cat.id] ?? '')}
              >
                Add
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function PantryTab() {
  const count = useLiveQuery(() => db.pantry.count(), []) ?? 0
  return (
    <div className="px-5 py-6 sm:px-6">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold text-ink-900">Pantry</h1>
        <p className="mt-1 text-sm text-ink-500">
          Keep this list of main ingredients current — weekly plans cook from it.
          Spices and staples are assumed; no need to list them.
        </p>
      </header>
      {count === 0 && (
        <div className="mb-6 rounded-2xl bg-forest-50 p-4 text-sm leading-relaxed text-forest-800">
          Your pantry is empty. Tap the suggestions below or add your own — just
          the main things: vegetables, proteins, pulses.
        </div>
      )}
      <PantryEditor />
    </div>
  )
}
