import type { ReactNode } from 'react'
import type { Recipe } from '../types'
import { MacroPills, Modal } from './ui'

export default function RecipeDetail({
  recipe,
  onClose,
  footer,
}: {
  recipe: Recipe | null
  onClose: () => void
  footer?: ReactNode
}) {
  return (
    <Modal open={recipe !== null} onClose={onClose} wide>
      {recipe && (
        <div>
          <div className="mb-1 flex items-center gap-2">
            {recipe.cuisine && (
              <span className="rounded-md bg-terra-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-terra-700">
                {recipe.cuisine}
              </span>
            )}
            <span className="text-xs text-ink-500">
              {recipe.servings} serving{recipe.servings > 1 ? 's' : ''} · per-serving nutrition
            </span>
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink-900">
            {recipe.name}
          </h2>
          {recipe.description && (
            <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
              {recipe.description}
            </p>
          )}
          <div className="mt-3">
            <MacroPills
              calories={recipe.calories}
              protein={recipe.protein}
              carbs={recipe.carbs}
              fat={recipe.fat}
            />
          </div>
          {recipe.healthySwap && (
            <div className="mt-4 rounded-xl bg-forest-50 p-3.5 text-sm leading-relaxed text-forest-800">
              <span className="font-semibold">Why it's healthier: </span>
              {recipe.healthySwap}
            </div>
          )}
          <h3 className="mt-5 mb-2 text-sm font-bold uppercase tracking-wide text-ink-500">
            Ingredients
          </h3>
          <ul className="space-y-1.5">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex items-baseline gap-2 text-sm text-ink-900">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 self-center rounded-full bg-forest-300" />
                <span>
                  <span className="font-medium">{ing.item}</span>
                  {ing.quantity && <span className="text-ink-500"> — {ing.quantity}</span>}
                </span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 mb-2 text-sm font-bold uppercase tracking-wide text-ink-500">
            Steps
          </h3>
          <ol className="space-y-2.5">
            {recipe.steps.map((step, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-ink-900">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-100 text-xs font-bold text-forest-700">
                  {i + 1}
                </span>
                <span className="pt-0.5">{step}</span>
              </li>
            ))}
          </ol>
          {footer && <div className="mt-6 flex flex-wrap gap-2">{footer}</div>}
        </div>
      )}
    </Modal>
  )
}
