import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import db, { getLLMSettings, LLM_PRESETS, saveLLMSettings } from '../../db'
import type { ActivityLevel, Goal, LLMPreset, LLMSettings, Profile, Sex } from '../../types'
import {
  ACTIVITY_LABELS,
  calorieTarget,
  GOAL_LABELS,
  macroTargets,
} from '../../lib/calories'
import { Button, Card, Chip, Field, Input, Modal, Segmented, Spinner, Textarea } from '../../components/ui'
import { COMMON_RESTRICTIONS, CUISINES } from '../onboarding/Onboarding'
import { createProvider } from '../../llm/provider'

export default function ProfileTab({ profile }: { profile: Profile }) {
  return (
    <div className="space-y-6 px-5 py-6 sm:px-6">
      <header>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Profile</h1>
      </header>
      <TargetCard profile={profile} />
      <BodyGoalsSection profile={profile} />
      <TastesSection profile={profile} />
      <HabitsSection profile={profile} />
      <LLMSection />
      <DangerZone />
    </div>
  )
}

function TargetCard({ profile }: { profile: Profile }) {
  const macros = macroTargets(profile.calorieTarget)
  return (
    <Card className="p-5">
      <p className="text-xs font-bold uppercase tracking-widest text-terra-500">
        Daily target
      </p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="font-display text-4xl font-semibold text-forest-700">
          {profile.calorieTarget.toLocaleString()}
        </span>
        <span className="text-ink-500">kcal</span>
      </div>
      <p className="mt-1.5 text-sm text-ink-500">
        ~{macros.protein}g protein · {macros.carbs}g carbs · {macros.fat}g fat ·
        Mifflin-St Jeor, {GOAL_LABELS[profile.goal].toLowerCase()}
      </p>
    </Card>
  )
}

function SectionCard({
  title,
  children,
  onSave,
  saved,
}: {
  title: string
  children: React.ReactNode
  onSave?: () => void
  saved?: boolean
}) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
        {onSave && (
          <Button variant="secondary" onClick={onSave}>
            {saved ? '✓ Saved' : 'Save'}
          </Button>
        )}
      </div>
      {children}
    </Card>
  )
}

function useSavedFlash(): [boolean, () => void] {
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    if (!saved) return
    const t = setTimeout(() => setSaved(false), 1800)
    return () => clearTimeout(t)
  }, [saved])
  return [saved, () => setSaved(true)]
}

async function updateProfile(patch: Partial<Profile>) {
  const current = (await db.profile.get('me'))!
  const merged = { ...current, ...patch }
  merged.calorieTarget = calorieTarget(
    merged.sex,
    merged.weightKg,
    merged.heightCm,
    merged.age,
    merged.activityLevel,
    merged.goal,
  )
  merged.updatedAt = Date.now()
  await db.profile.put(merged)
}

function BodyGoalsSection({ profile }: { profile: Profile }) {
  const [age, setAge] = useState(String(profile.age))
  const [sex, setSex] = useState<Sex>(profile.sex)
  const [height, setHeight] = useState(String(profile.heightCm))
  const [weight, setWeight] = useState(String(profile.weightKg))
  const [goal, setGoal] = useState<Goal>(profile.goal)
  const [activity, setActivity] = useState<ActivityLevel>(profile.activityLevel)
  const [saved, flash] = useSavedFlash()

  const ageN = parseInt(age, 10)
  const h = parseFloat(height)
  const w = parseFloat(weight)
  const valid = ageN >= 13 && ageN <= 100 && h >= 90 && h <= 250 && w >= 25 && w <= 350

  const save = async () => {
    if (!valid) return
    await updateProfile({
      age: ageN,
      sex,
      heightCm: h,
      weightKg: w,
      goal,
      activityLevel: activity,
    })
    flash()
  }

  return (
    <SectionCard title="Body & goal" onSave={save} saved={saved}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Age">
            <Input type="number" value={age} onChange={(e) => setAge(e.target.value)} />
          </Field>
          <Field label="Height (cm)">
            <Input type="number" value={height} onChange={(e) => setHeight(e.target.value)} />
          </Field>
          <Field label="Weight (kg)">
            <Input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </Field>
        </div>
        <Field label="Sex" group>
          <Segmented
            options={[
              { value: 'female', label: 'Female' },
              { value: 'male', label: 'Male' },
            ]}
            value={sex}
            onChange={setSex}
          />
        </Field>
        <Field label="Goal" group>
          <Segmented
            options={(Object.keys(GOAL_LABELS) as Goal[]).map((g) => ({
              value: g,
              label: g === 'lose' ? 'Lose' : g === 'maintain' ? 'Maintain' : 'Gain',
            }))}
            value={goal}
            onChange={setGoal}
          />
        </Field>
        <Field label="Activity level">
          <select
            value={activity}
            onChange={(e) => setActivity(e.target.value as ActivityLevel)}
            className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-[15px] text-ink-900 outline-none focus:border-forest-400"
          >
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
              <option key={a} value={a}>
                {ACTIVITY_LABELS[a]}
              </option>
            ))}
          </select>
        </Field>
        {!valid && (
          <p className="text-xs text-terra-600">
            Check the numbers — age 13–100, height 90–250 cm, weight 25–350 kg.
          </p>
        )}
      </div>
    </SectionCard>
  )
}

function TastesSection({ profile }: { profile: Profile }) {
  const [cuisines, setCuisines] = useState<string[]>(profile.cuisines)
  const [restrictions, setRestrictions] = useState<string[]>(profile.restrictions)
  const [custom, setCustom] = useState('')
  const [saved, flash] = useSavedFlash()

  const toggle = (list: string[], set: (v: string[]) => void, item: string) =>
    set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  const save = async () => {
    if (cuisines.length === 0) return
    await updateProfile({ cuisines, restrictions })
    flash()
  }

  return (
    <SectionCard title="Cuisines & restrictions" onSave={save} saved={saved}>
      <Field label="Favorite cuisines" group>
        <div className="flex flex-wrap gap-2 pt-1">
          {CUISINES.map((c) => (
            <Chip key={c} selected={cuisines.includes(c)} onClick={() => toggle(cuisines, setCuisines, c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Field>
      <div className="mt-4">
        <Field label="Restrictions & allergies" group>
          <div className="flex flex-wrap gap-2 pt-1">
            {[...new Set([...COMMON_RESTRICTIONS, ...restrictions])].map((r) => (
              <Chip key={r} selected={restrictions.includes(r)} onClick={() => toggle(restrictions, setRestrictions, r)}>
                {r}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="mt-2 flex max-w-xs gap-2">
          <Input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && custom.trim()) {
                setRestrictions([...restrictions, custom.trim()])
                setCustom('')
              }
            }}
            placeholder="Add another…"
          />
          <Button
            variant="secondary"
            disabled={!custom.trim()}
            onClick={() => {
              setRestrictions([...restrictions, custom.trim()])
              setCustom('')
            }}
          >
            Add
          </Button>
        </div>
      </div>
      {cuisines.length === 0 && (
        <p className="mt-3 text-xs text-terra-600">Pick at least one cuisine.</p>
      )}
    </SectionCard>
  )
}

function HabitsSection({ profile }: { profile: Profile }) {
  const [habits, setHabits] = useState(profile.habits)
  const [saved, flash] = useSavedFlash()
  const valid = habits.breakfast.trim() && habits.lunch.trim() && habits.dinner.trim()

  const save = async () => {
    if (!valid) return
    await updateProfile({ habits })
    flash()
  }

  return (
    <SectionCard title="What you typically eat" onSave={save} saved={saved}>
      <p className="mb-4 -mt-2 text-sm text-ink-500">
        Plans are healthier versions of these meals — keep them honest.
      </p>
      <div className="space-y-3">
        {(['breakfast', 'lunch', 'dinner', 'snacks'] as const).map((slot) => (
          <Field key={slot} label={slot[0].toUpperCase() + slot.slice(1)}>
            <Textarea
              rows={2}
              value={habits[slot]}
              onChange={(e) => setHabits({ ...habits, [slot]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      {!valid && (
        <p className="mt-3 text-xs text-terra-600">
          Breakfast, lunch and dinner can't be empty.
        </p>
      )}
    </SectionCard>
  )
}

function LLMSection() {
  const stored = useLiveQuery(() => getLLMSettings(), [])
  const [form, setForm] = useState<LLMSettings | null>(null)
  const [saved, flash] = useSavedFlash()
  const [testState, setTestState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [testMessage, setTestMessage] = useState('')

  useEffect(() => {
    if (stored && form === null) setForm(stored)
  }, [stored, form])

  if (!form) return null

  const setPreset = (preset: LLMPreset) => {
    const p = LLM_PRESETS[preset]
    // Drop the old key on provider switch so it's never sent to a different host.
    const apiKey = preset === form.preset ? form.apiKey : ''
    setForm({ preset, baseUrl: p.baseUrl, model: p.model, apiKey })
  }

  const save = async () => {
    await saveLLMSettings(form)
    flash()
  }

  const test = async () => {
    setTestState('testing')
    setTestMessage('')
    try {
      const provider = createProvider(form)
      const reply = await provider.chat(
        [{ role: 'user', content: 'Reply with the single word: ready' }],
        { maxTokens: 20, temperature: 0 },
      )
      setTestState('ok')
      setTestMessage(`Connected — model replied: "${reply.trim().slice(0, 40)}"`)
    } catch (e) {
      setTestState('fail')
      setTestMessage(e instanceof Error ? e.message : String(e))
    }
  }

  const needsKey = LLM_PRESETS[form.preset]?.needsKey

  return (
    <SectionCard title="AI model" onSave={save} saved={saved}>
      <p className="mb-4 -mt-2 text-sm text-ink-500">
        Nourish runs on free, open-source models. Pick a provider — Groq's free
        tier is the easiest start (get a key at console.groq.com).
      </p>
      <div className="space-y-4">
        <Field label="Provider">
          <select
            value={form.preset}
            onChange={(e) => setPreset(e.target.value as LLMPreset)}
            className="w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-[15px] text-ink-900 outline-none focus:border-forest-400"
          >
            {Object.entries(LLM_PRESETS).map(([id, p]) => (
              <option key={id} value={id}>
                {p.label}
              </option>
            ))}
          </select>
        </Field>
        {(needsKey || form.apiKey) && (
          <Field label="API key" hint="Stored only on this device.">
            <Input
              type="password"
              value={form.apiKey}
              onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
              placeholder={form.preset === 'groq' ? 'gsk_…' : 'Your API key'}
            />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Base URL">
            <Input
              value={form.baseUrl}
              onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
              placeholder="https://…/v1"
            />
          </Field>
          <Field label="Model">
            <Input
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="model id"
            />
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={test} disabled={testState === 'testing'}>
            {testState === 'testing' ? <Spinner /> : 'Test connection'}
          </Button>
          {testMessage && (
            <p className={`text-xs leading-snug ${testState === 'ok' ? 'text-forest-600' : 'text-terra-600'}`}>
              {testMessage}
            </p>
          )}
        </div>
      </div>
    </SectionCard>
  )
}

function DangerZone() {
  const [confirming, setConfirming] = useState(false)
  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-semibold text-ink-900">Data</h2>
      <p className="mt-1 text-sm text-ink-500">
        Everything lives in this browser — nothing is sent anywhere except your
        chats to the AI provider you chose.
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
        Erase all data & start over
      </Button>
      <Modal open={confirming} onClose={() => setConfirming(false)} title="Erase everything?">
        <p className="text-sm leading-relaxed text-ink-700">
          This permanently deletes your profile, plans, pantry, lists and chat
          history from this device. There is no undo.
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={async () => {
              await db.delete()
              window.location.reload()
            }}
          >
            Erase everything
          </Button>
        </div>
      </Modal>
    </Card>
  )
}
