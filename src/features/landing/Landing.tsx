import { Logo } from '../../App'
import { Button } from '../../components/ui'
import { CUISINES } from '../onboarding/Onboarding'

const FEATURES: { title: string; body: string; icon: React.ReactNode }[] = [
  {
    title: 'Your food, upgraded',
    body: 'Tell us what you actually eat for breakfast, lunch and dinner. Nourish rebuilds those exact meals — never generic diet food — with less oil, more protein, and smarter swaps.',
    icon: (
      <path d="M24 38c-7 0-12-5-12-12 0-8 6-14 14-14 4 0 8 1 10 2-1 2-2 6-2 9 0 9-4 15-10 15Z M24 38c0-10 3-17 10-24" />
    ),
  },
  {
    title: 'A full week, planned',
    body: 'A calorie target computed with the Mifflin-St Jeor formula, then a 7-day plan of real recipes hitting that target — ingredients, steps, and per-serving macros for every meal.',
    icon: <path d="M4 8h20v22a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8Zm0 8h20M12 4v6M20 4v6" />,
  },
  {
    title: 'Cooks from your pantry',
    body: "Keep a list of what's in your kitchen. Before every new week, Nourish asks you to update it, then plans around what you already have — and asks before adding anything new to a shopping list.",
    icon: <path d="M6 12h20M6 12a3 3 0 0 1-1.5-5.6L14.4 3a5 5 0 0 1 3.2 0l9.9 3.4A3 3 0 0 1 26 12M7 12v18a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V12M12 20h8" />,
  },
  {
    title: 'A recipe assistant that listens',
    body: '"Less oil." "Make it South Indian." "I don\'t have paneer." Chat with Discover until a recipe actually fits, then save it or drop it straight into your week.',
    icon: <path d="M28 16a11 11 0 0 1-11 11H6l3.5-3.5A11 11 0 1 1 28 16Z M12 14.5h8M12 19h4.5" />,
  },
]

const STEPS = [
  {
    n: '1',
    title: 'Tell us about you',
    body: 'Age, height, weight, activity level and goal — we compute a safe daily calorie target instantly.',
  },
  {
    n: '2',
    title: 'Pick your cuisines & habits',
    body: 'Choose your favorite cuisines and describe a normal day of eating. This is what your plan is built from.',
  },
  {
    n: '3',
    title: 'Get your week',
    body: 'A full 7-day plan generates, cooking from your pantry first and asking before anything new goes on the shopping list.',
  },
  {
    n: '4',
    title: 'Refine anytime',
    body: 'Swap in a recipe from the Discover chat, save favorites to your wishlist, and re-plan whenever your habits change.',
  },
]

export default function Landing() {
  return (
    <div className="min-h-dvh bg-cream-100 text-ink-900">
      {/* Nav */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-lg font-semibold text-forest-800">Nourish</span>
        </div>
        <a href="/">
          <Button>Open the app</Button>
        </a>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-3xl px-6 pb-16 pt-10 text-center sm:pt-16">
        <span className="inline-block rounded-full bg-forest-100 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-forest-700">
          Free, forever &middot; No account needed
        </span>
        <h1 className="mt-6 font-display text-4xl font-semibold leading-tight text-ink-900 sm:text-5xl">
          Healthier versions of the food you already love.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-ink-500">
          Nourish never asks you to give up your cuisine. It plans your week
          around the meals you already eat — idli, biryani, tacos, ramen —
          upgraded to hit your calorie goal.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a href="/">
            <Button className="w-full px-8 py-3.5 text-base sm:w-auto">
              Start your week, free
            </Button>
          </a>
          <a href="#how-it-works" className="text-sm font-semibold text-forest-700 hover:text-forest-800">
            See how it works &darr;
          </a>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {CUISINES.slice(0, 8).map((c) => (
            <span
              key={c}
              className="rounded-full border border-cream-300 bg-cream-50 px-3.5 py-1.5 text-xs font-medium text-ink-700"
            >
              {c}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-6 py-12">
        <div className="grid gap-5 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl bg-cream-50 p-6 shadow-soft">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50 text-forest-500">
                <svg width="22" height="22" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {f.icon}
                </svg>
              </div>
              <h3 className="font-display text-lg font-semibold text-ink-900">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-5xl px-6 py-12">
        <h2 className="text-center font-display text-3xl font-semibold text-ink-900">
          How it works
        </h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div key={s.n}>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-600 font-display text-sm font-bold text-cream-50">
                {s.n}
              </div>
              <h3 className="mt-3 font-display text-base font-semibold text-ink-900">
                {s.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tech / trust */}
      <section className="mx-auto max-w-3xl px-6 py-12">
        <div className="rounded-2xl bg-forest-50 p-6 text-center sm:p-8">
          <h2 className="font-display text-xl font-semibold text-forest-800">
            Built to be free, always
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-forest-800/80">
            Nourish runs on open-source, free-tier AI models (Groq, OpenRouter,
            or your own local Ollama) — never a paid API. Your profile, pantry,
            plans and lists are stored only on your device. There's nothing to
            sign up for and nothing to pay.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {['React', 'Vite', 'TypeScript', 'Tailwind CSS', 'Dexie / IndexedDB', 'PWA', 'Groq (free tier)'].map(
              (t) => (
                <span
                  key={t}
                  className="rounded-full bg-cream-50 px-3 py-1 text-xs font-semibold text-forest-700"
                >
                  {t}
                </span>
              ),
            )}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="mx-auto max-w-3xl px-6 pb-20 pt-4 text-center">
        <h2 className="font-display text-2xl font-semibold text-ink-900">
          Your next meal can be the same one you love — just better.
        </h2>
        <a href="/" className="mt-6 inline-block">
          <Button className="px-8 py-3.5 text-base">Get started free</Button>
        </a>
      </section>

      <footer className="border-t border-cream-200 py-6 text-center text-xs text-ink-300">
        Nourish &middot; free and open-source, always
      </footer>
    </div>
  )
}
