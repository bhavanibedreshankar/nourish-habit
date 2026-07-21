import type { PantryItem, Profile, Recipe } from '../types'
import { GOAL_LABELS, macroTargets } from '../lib/calories'
import { dayName } from '../lib/dates'

export const RECIPE_SCHEMA = `{
  "name": "dish name",
  "cuisine": "cuisine name",
  "description": "one appetizing sentence",
  "healthySwap": "one sentence: what makes this version healthier than the usual one",
  "servings": 1,
  "calories": <kcal per serving, integer>,
  "protein": <grams per serving, integer>,
  "carbs": <grams per serving, integer>,
  "fat": <grams per serving, integer>,
  "ingredients": [{"item": "ingredient", "quantity": "amount", "main": true|false}],
  "steps": ["step 1", "step 2"]
}
Mark "main": true ONLY for main ingredients — vegetables, meat/fish/eggs/paneer/tofu, pulses/legumes. Spices, oils, staples (rice, flour, bread), dairy for cooking and condiments are "main": false.`

export function profileContext(profile: Profile, pantry: PantryItem[]): string {
  const macros = macroTargets(profile.calorieTarget)
  const pantryList =
    pantry.length > 0
      ? pantry.map((p) => p.name).join(', ')
      : '(pantry list is empty)'
  return `USER PROFILE
- Goal: ${GOAL_LABELS[profile.goal]}; daily target ${profile.calorieTarget} kcal (~${macros.protein}g protein, ${macros.carbs}g carbs, ${macros.fat}g fat).
- Dietary restrictions/allergies: ${profile.restrictions.length > 0 ? profile.restrictions.join(', ') : 'none'}. NEVER violate these.
- Favorite cuisines: ${profile.cuisines.join(', ')}.
- What they typically eat now — breakfast: ${profile.habits.breakfast || 'not specified'}; lunch: ${profile.habits.lunch || 'not specified'}; dinner: ${profile.habits.dinner || 'not specified'}; snacks: ${profile.habits.snacks || 'none'}.
- Main ingredients at home: ${pantryList}.`
}

export const PLANNER_SYSTEM = `You are a nutrition-focused meal planner. Your philosophy: people stick to food they already love, so you UPGRADE their habitual meals into healthier versions — you never replace their cuisine with generic "diet food". Healthier means: more vegetables and protein, whole grains over refined, less oil/sugar/deep-frying, sensible portions — while keeping the dish recognizably the same food they described.

You respond with STRICT JSON only — no prose, no markdown fences, no comments.`

export function dayPlanPrompt(
  profile: Profile,
  pantry: PantryItem[],
  date: string,
  usedMealNames: string[],
): string {
  const wantSnack = profile.habits.snacks.trim().length > 0
  const slots = wantSnack
    ? '"breakfast", "lunch", "snack", "dinner"'
    : '"breakfast", "lunch", "dinner"'
  return `${profileContext(profile, pantry)}

Plan ${dayName(date)}'s meals. Requirements:
1. One meal per slot: ${slots}. Total calories across the day within ±7% of ${profile.calorieTarget} kcal.
2. Each meal must be a HEALTHIER VERSION of the kind of food this user actually eats (see their typical day), drawn from their favorite cuisines. Keep dishes culturally authentic and recognizable.
3. Prefer pantry ingredients where natural, but do not force them — pick the right dish first.
4. Respect all dietary restrictions.
${usedMealNames.length > 0 ? `5. Do NOT repeat these already-planned dishes: ${usedMealNames.join(', ')}.` : ''}

Respond with exactly this JSON shape:
{"meals": [{"slot": "breakfast", "recipe": <recipe object>}, ...one entry per slot...]}

Recipe object shape:
${RECIPE_SCHEMA}`
}

export function adaptRecipePrompt(
  recipe: Recipe,
  unavailable: string[],
  pantry: PantryItem[],
  profile: Profile,
): string {
  return `${profileContext(profile, pantry)}

The user does NOT have and will not buy: ${unavailable.join(', ')}.

Adapt this recipe so it uses none of those ingredients, substituting main ingredients the user has at home (or common staples). Keep the dish's spirit, cuisine and health profile; update name/description/nutrition if substitutions change them.

Current recipe:
${JSON.stringify(recipe, null, 2)}

Respond with STRICT JSON only — the full adapted recipe in exactly this shape:
${RECIPE_SCHEMA}`
}

export function chatSystemPrompt(profile: Profile, pantry: PantryItem[]): string {
  return `You are Nourish's recipe assistant — a warm, practical cook who helps people find healthy versions of food they actually crave. You work iteratively: propose, listen to feedback ("less oil", "make it South Indian", "I don't have paneer"), and refine until it fits.

${profileContext(profile, pantry)}

Guidelines:
- Keep prose SHORT (2-4 sentences). The recipe card carries the detail.
- Favor the user's cuisines and pantry; respect restrictions absolutely.
- Healthier, not blander: upgrade technique and ingredients, keep the flavor.
- When you propose or revise a concrete recipe, end your message with the complete recipe in a fenced block EXACTLY like this:

\`\`\`recipe
${RECIPE_SCHEMA}
\`\`\`

- Every time you change the recipe, output the full updated recipe block again.
- If you are only asking a clarifying question, omit the recipe block.`
}
