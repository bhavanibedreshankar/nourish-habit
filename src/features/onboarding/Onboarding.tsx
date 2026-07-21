import { useMemo, useState } from 'react'
import { Logo } from '../../App'
import { Button, Chip, Field, Input, Segmented, Textarea } from '../../components/ui'
import db from '../../db'
import {
  ACTIVITY_LABELS,
  calorieTarget,
  ftInToCm,
  GOAL_LABELS,
  lbToKg,
  macroTargets,
  tdee,
} from '../../lib/calories'
import type { ActivityLevel, Goal, Sex } from '../../types'

export const CUISINES = [
  'South Indian',
  'North Indian',
  'Indo-Chinese',
  'Thai',
  'American',
  'Mexican',
  'Italian',
  'Japanese',
  'Mediterranean',
  'Middle Eastern',
  'Korean',
]

export const COMMON_RESTRICTIONS = [
  'Vegetarian',
  'Vegan',
  'Eggetarian',
  'Halal',
  'Gluten-free',
  'Lactose intolerant',
  'Nut allergy',
  'Shellfish allergy',
  'Diabetic-friendly',
]

const TOTAL_STEPS = 6

export default function Onboarding() {
  const [step, setStep] = useState(0)

  // Step 1 — about you
  const [name, setName] = useState('')
  const [age, setAge] = useState('')
  const [sex, setSex] = useState<Sex>('female')
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric')
  const [heightCm, setHeightCm] = useState('')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [weightLb, setWeightLb] = useState('')

  // Step 2 — goal & activity
  const [goal, setGoal] = useState<Goal>('lose')
  const [activity, setActivity] = useState<ActivityLevel>('light')

  // Step 3 — restrictions
  const [restrictions, setRestrictions] = useState<string[]>([])
  const [customRestriction, setCustomRestriction] = useState('')

  // Step 4 — cuisines
  const [cuisines, setCuisines] = useState<string[]>([])

  // Step 5 — habits
  const [breakfast, setBreakfast] = useState('')
  const [lunch, setLunch] = useState('')
  const [dinner, setDinner] = useState('')
  const [snacks, setSnacks] = useState('')

  const parsed = useMemo(() => {
    const ageN = parseInt(age, 10)
    const h =
      units === 'metric'
        ? parseFloat(heightCm)
        : ftInToCm(parseFloat(heightFt) || 0, parseFloat(heightIn) || 0)
    const w = units === 'metric' ? parseFloat(weightKg) : lbToKg(parseFloat(weightLb) || 0)
    return { ageN, h, w }
  }, [age, units, heightCm, heightFt, heightIn, weightKg, weightLb])

  const aboutValid =
    parsed.ageN >= 13 &&
    parsed.ageN <= 100 &&
    parsed.h >= 90 &&
    parsed.h <= 250 &&
    parsed.w >= 25 &&
    parsed.w <= 350

  const habitsValid =
    breakfast.trim().length > 0 && lunch.trim().length > 0 && dinner.trim().length > 0

  const target = aboutValid
    ? calorieTarget(sex, parsed.w, parsed.h, parsed.ageN, activity, goal)
    : 0
  const maintenance = aboutValid
    ? Math.round(tdee(sex, parsed.w, parsed.h, parsed.ageN, activity))
    : 0
  const macros = macroTargets(target)

  const toggle = (list: string[], set: (v: string[]) => void, item: string) =>
    set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

  const addCustomRestriction = () => {
    const v = customRestriction.trim()
    if (v && !restrictions.includes(v)) setRestrictions([...restrictions, v])
    setCustomRestriction('')
  }

  const finish = async () => {
    if (!aboutValid || !habitsValid || cuisines.length === 0) return
    await db.profile.put({
      id: 'me',
      name: name.trim(),
      age: parsed.ageN,
      sex,
      heightCm: parsed.h,
      weightKg: parsed.w,
      activityLevel: activity,
      goal,
      restrictions,
      cuisines,
      habits: {
        breakfast: breakfast.trim(),
        lunch: lunch.trim(),
        dinner: dinner.trim(),
        snacks: snacks.trim(),
      },
      calorieTarget: target,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
  }

  const canNext =
    step === 0 ||
    (step === 1 && aboutValid) ||
    step === 2 ||
    step === 3 ||
    (step === 4 && cuisines.length > 0) ||
    (step === 5 && habitsValid)

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col px-6 py-8">
      {/* Progress */}
      {step > 0 && (
        <div className="mb-8 flex items-center gap-3">
          <button
            onClick={() => setStep(step - 1)}
            aria-label="Back"
            className="rounded-full p-2 text-ink-500 hover:bg-cream-200 cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="flex flex-1 gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i < step ? 'bg-forest-500' : 'bg-cream-300'
                }`}
              />
            ))}
          </div>
        </div>
      )}

      <div key={step} className="flex-1 animate-fade-up">
        {step === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Logo size={72} />
            <h1 className="mt-6 font-display text-4xl font-semibold text-ink-900">
              Nourish
            </h1>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-500">
              Healthier versions of the food you already love. No diet food, no
              giving up your cuisine — just smarter takes on your everyday meals.
            </p>
            <div className="mt-10 w-full">
              <Button className="w-full py-3.5 text-base" onClick={() => setStep(1)}>
                Get started
              </Button>
              <p className="mt-4 text-xs text-ink-300">
                Free forever · Your data stays on your device
              </p>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <StepHeading
              title="About you"
              body="This is only used to calculate your daily calorie target."
            />
            <Field label="Name (optional)">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="What should we call you?" />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Age">
                <Input
                  type="number"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 29"
                />
              </Field>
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
            </div>
            <Segmented
              options={[
                { value: 'metric', label: 'cm · kg' },
                { value: 'imperial', label: 'ft · lb' },
              ]}
              value={units}
              onChange={setUnits}
            />
            {units === 'metric' ? (
              <div className="grid grid-cols-2 gap-4">
                <Field label="Height (cm)">
                  <Input type="number" inputMode="decimal" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} placeholder="e.g. 165" />
                </Field>
                <Field label="Weight (kg)">
                  <Input type="number" inputMode="decimal" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder="e.g. 68" />
                </Field>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-4">
                <Field label="Height (ft)">
                  <Input type="number" inputMode="numeric" value={heightFt} onChange={(e) => setHeightFt(e.target.value)} placeholder="5" />
                </Field>
                <Field label="(in)">
                  <Input type="number" inputMode="numeric" value={heightIn} onChange={(e) => setHeightIn(e.target.value)} placeholder="6" />
                </Field>
                <Field label="Weight (lb)">
                  <Input type="number" inputMode="decimal" value={weightLb} onChange={(e) => setWeightLb(e.target.value)} placeholder="150" />
                </Field>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <StepHeading
              title="Your goal"
              body="We'll set a safe daily calorie target around it."
            />
            <div className="space-y-2.5">
              {(Object.keys(GOAL_LABELS) as Goal[]).map((g) => (
                <OptionRow key={g} selected={goal === g} onClick={() => setGoal(g)} label={GOAL_LABELS[g]} />
              ))}
            </div>
            <Field label="How active are you?" group>
              <div className="space-y-2.5">
                {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
                  <OptionRow
                    key={a}
                    selected={activity === a}
                    onClick={() => setActivity(a)}
                    label={ACTIVITY_LABELS[a]}
                  />
                ))}
              </div>
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <StepHeading
              title="Anything you avoid?"
              body="Restrictions and allergies are always respected in every plan and recipe. Skip if none apply."
            />
            <div className="flex flex-wrap gap-2">
              {COMMON_RESTRICTIONS.map((r) => (
                <Chip key={r} selected={restrictions.includes(r)} onClick={() => toggle(restrictions, setRestrictions, r)}>
                  {r}
                </Chip>
              ))}
              {restrictions
                .filter((r) => !COMMON_RESTRICTIONS.includes(r))
                .map((r) => (
                  <Chip key={r} selected onClick={() => toggle(restrictions, setRestrictions, r)}>
                    {r} ✕
                  </Chip>
                ))}
            </div>
            <div className="flex gap-2">
              <Input
                value={customRestriction}
                onChange={(e) => setCustomRestriction(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustomRestriction()}
                placeholder="Add another (e.g. no beef)"
              />
              <Button variant="secondary" onClick={addCustomRestriction} disabled={!customRestriction.trim()}>
                Add
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <StepHeading
              title="Cuisines you love"
              body="Pick all that apply — your weekly plan is built from these."
            />
            <div className="flex flex-wrap gap-2">
              {CUISINES.map((c) => (
                <Chip key={c} selected={cuisines.includes(c)} onClick={() => toggle(cuisines, setCuisines, c)}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <StepHeading
              title="What does a normal day look like?"
              body="Be specific — this is the heart of Nourish. Your plan will be healthier versions of exactly these meals, not generic diet food."
            />
            <Field label="Breakfast">
              <Textarea rows={2} value={breakfast} onChange={(e) => setBreakfast(e.target.value)} placeholder="e.g. Idli with chutney, or bread omelette and chai" />
            </Field>
            <Field label="Lunch">
              <Textarea rows={2} value={lunch} onChange={(e) => setLunch(e.target.value)} placeholder="e.g. Rice, sambar, a vegetable curry, curd" />
            </Field>
            <Field label="Dinner">
              <Textarea rows={2} value={dinner} onChange={(e) => setDinner(e.target.value)} placeholder="e.g. Chapati with paneer or chicken curry" />
            </Field>
            <Field label="Snacks" hint="Leave empty if you don't usually snack.">
              <Textarea rows={2} value={snacks} onChange={(e) => setSnacks(e.target.value)} placeholder="e.g. Biscuits with evening tea, mixture, fruit" />
            </Field>
          </div>
        )}

        {step === 6 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-terra-500">
              Your daily target
            </p>
            <p className="mt-3 font-display text-6xl font-semibold text-forest-700">
              {target.toLocaleString()}
            </p>
            <p className="mt-1 text-lg text-ink-500">kcal / day</p>
            <div className="mt-6 flex gap-3">
              {[
                { label: 'Protein', v: `${macros.protein}g` },
                { label: 'Carbs', v: `${macros.carbs}g` },
                { label: 'Fat', v: `${macros.fat}g` },
              ].map((m) => (
                <div key={m.label} className="rounded-2xl bg-cream-50 px-5 py-3 shadow-soft">
                  <p className="text-lg font-bold text-ink-900">{m.v}</p>
                  <p className="text-xs text-ink-500">{m.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-ink-500">
              Based on the Mifflin-St Jeor formula: your maintenance is about{' '}
              {maintenance.toLocaleString()} kcal, adjusted for your goal to{' '}
              {GOAL_LABELS[goal].toLowerCase()}. You can tweak everything later in
              Profile.
            </p>
          </div>
        )}
      </div>

      {step > 0 && (
        <div className="mt-8">
          {step < 6 ? (
            <Button className="w-full py-3.5 text-base" disabled={!canNext} onClick={() => setStep(step + 1)}>
              {step === 3 && restrictions.length === 0 ? 'Skip — no restrictions' : 'Continue'}
            </Button>
          ) : (
            <Button className="w-full py-3.5 text-base" onClick={finish}>
              Start eating better
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function StepHeading({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h1 className="font-display text-[28px] font-semibold leading-tight text-ink-900">
        {title}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{body}</p>
    </div>
  )
}

function OptionRow({
  selected,
  onClick,
  label,
}: {
  selected: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all cursor-pointer ${
        selected
          ? 'border-forest-500 bg-forest-50 text-forest-800'
          : 'border-cream-300 bg-cream-50 text-ink-700 hover:border-forest-200'
      }`}
    >
      {label}
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
          selected ? 'border-forest-500 bg-forest-500' : 'border-cream-300'
        }`}
      >
        {selected && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fdfbf6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        )}
      </span>
    </button>
  )
}
