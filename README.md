# Nourish 🥬

**Healthier versions of the food you already love.**

📄 **See what it does:** https://nourish-habit.vercel.app/landing
🚀 **Try it now:** https://nourish-habit.vercel.app

Nourish is a free meal-planning app for people who struggle to build healthy
eating habits. Instead of prescribing generic "diet food", it takes what you
*actually* eat on a normal day — idli and chutney, chapati and paneer, tacos,
ramen — and plans a week of healthier versions of those same meals, tuned to
your calorie target and cooked from your own pantry.

Everything in the stack is free and open-source. There is **zero recurring
cost** to run it, and no account is required — all data lives on your device.

## Features

- **Onboarding** — collects age, sex, height, weight, activity level, goal,
  dietary restrictions, favorite cuisines, and (crucially) what you typically
  eat each day. Computes a daily calorie target with the Mifflin-St Jeor
  formula plus an activity multiplier and goal adjustment, with safe minimum
  floors.
- **Weekly planner** — generates 7 days of meals that hit your calorie target,
  drawn from your cuisines and modeled on your habitual meals. Every meal has a
  full recipe: ingredients, steps, per-serving calories and macros, and a note
  on what makes it healthier than the usual version.
- **Pantry** — a persistent list of the main ingredients you have at home
  (vegetables, proteins, pulses — not spices or staples). Each new week starts
  with a "is your pantry up to date?" check.
- **Missing-ingredient flow** — when the plan calls for a main ingredient you
  don't have, Nourish asks whether you'll buy it. Yes → it lands on the
  shopping list. No → the recipe is adapted to what you have.
- **Shopping list & wishlist** — check off purchases; save recipes to try later
  and slot them into any week's plan.
- **Discover (chat)** — a conversational recipe finder. Describe a craving,
  get a recipe card, refine it ("less oil", "make it South Indian", "I don't
  have paneer"), then save it to the wishlist or add it straight to your plan.

## Stack (all free / open-source)

| Layer        | Choice                                   | Why                                                        |
| ------------ | ---------------------------------------- | ---------------------------------------------------------- |
| UI           | React 19 + Vite + TypeScript             | Lean, fast, one codebase for web and mobile                 |
| Styling      | Tailwind CSS v4, Fraunces + Outfit fonts | Intentional design, self-hosted fonts (no external calls)   |
| Persistence  | Dexie.js over IndexedDB                  | Local-first; profile, plans, pantry, lists survive sessions |
| Mobile       | PWA (vite-plugin-pwa)                    | Installable on iOS/Android home screen, offline shell       |
| LLM          | Any OpenAI-compatible endpoint           | Swappable behind one `LLMProvider` interface                |
| Hosting      | Any static host (Vercel/Netlify/Pages)   | Static files only — free tier is plenty                     |

### The LLM layer

The app talks to a single interface (`src/llm/provider.ts`):

```ts
interface LLMProvider {
  chat(messages: ChatMsg[], opts?: ChatOptions): Promise<string>
}
```

The bundled `OpenAICompatProvider` works with any OpenAI-compatible endpoint.
Three presets ship in **Profile → AI model**:

| Preset                | Cost                   | Notes                                                          |
| --------------------- | ---------------------- | -------------------------------------------------------------- |
| **Groq** (default)    | Free tier              | Open-weight Llama 3.3 70B. Get a key at <https://console.groq.com> |
| **OpenRouter**        | Free models            | e.g. `meta-llama/llama-3.3-70b-instruct:free`. Key at <https://openrouter.ai> |
| **Ollama** (local)    | Free, fully offline    | `brew install ollama && ollama pull llama3.2` — no key, no cloud |

Plus a **Custom** preset for any other OpenAI-compatible server (LM Studio,
vLLM, llama.cpp server…). API keys are stored only in your browser's IndexedDB
and sent only to the provider you chose.

> **Ollama note:** to use Ollama from a browser page served on another origin,
> start it with `OLLAMA_ORIGINS='*' ollama serve` (CORS).

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
```

Other commands:

```bash
npm test           # unit tests (vitest)
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build locally
node scripts/gen-icons.mjs   # regenerate PWA icons from public/favicon.svg
```

## Deploy for free

The build output (`dist/`) is pure static files. Any free static host works:

- **Vercel:** `npm i -g vercel && vercel deploy --prod` (zero config, Vite is auto-detected)
- **Netlify:** drag `dist/` into the dashboard, or `netlify deploy`
- **GitHub Pages:** push `dist/` to a `gh-pages` branch

## Use it on your phone

Nourish is a PWA — no app store needed:

1. Open the deployed URL (or your LAN dev URL) in the phone's browser.
2. **iOS Safari:** Share → *Add to Home Screen*. **Android Chrome:** menu → *Install app*.
3. It launches full-screen with its own icon; data persists on the device.

Each device keeps its own local data (there is no account system by design).
On each device, set the AI provider once in **Profile → AI model**.

## Project layout

```
src/
  db.ts                  # Dexie schema + LLM settings persistence
  types.ts               # shared domain types
  lib/calories.ts        # Mifflin-St Jeor, activity multipliers, macros
  llm/
    provider.ts          # LLMProvider interface + OpenAI-compatible adapter
    prompts.ts           # planner / adapter / chat prompts
    parse.ts             # JSON extraction + validation of model output
    planner.ts           # week generation, pantry matching, recipe adaptation
  features/
    onboarding/          # first-launch wizard
    plan/                # weekly planner + missing-ingredient flow
    pantry/              # pantry editor
    chat/                # Discover chat + add-to-plan
    lists/               # shopping list + wishlist
    profile/             # profile editing, AI model settings, data reset
```
