import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { useEffect } from 'react'

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
}) {
  const styles = {
    primary:
      'bg-forest-600 text-cream-50 hover:bg-forest-700 active:bg-forest-800 shadow-soft',
    secondary:
      'bg-cream-50 text-forest-700 border border-cream-300 hover:border-forest-300 hover:bg-forest-50',
    ghost: 'text-forest-600 hover:bg-forest-50',
    danger: 'bg-terra-100 text-terra-700 hover:bg-terra-200',
  }[variant]
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer ${styles} ${className}`}
      {...props}
    />
  )
}

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl bg-cream-50 shadow-soft ${onClick ? 'cursor-pointer transition-shadow hover:shadow-lift' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

export function Chip({
  selected,
  children,
  onClick,
}: {
  selected?: boolean
  children: ReactNode
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-4 py-2 text-sm font-medium transition-all cursor-pointer border ${
        selected
          ? 'bg-forest-600 border-forest-600 text-cream-50 shadow-soft'
          : 'bg-cream-50 border-cream-300 text-ink-700 hover:border-forest-300'
      }`}
    >
      {children}
    </button>
  )
}

export function Field({
  label,
  hint,
  group,
  children,
}: {
  label: string
  hint?: string
  /** Use for button/chip groups — a <label> wrapper would give every button inside it the same accessible name. */
  group?: boolean
  children: ReactNode
}) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </Tag>
  )
}

const inputClass =
  'w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2.5 text-[15px] text-ink-900 placeholder:text-ink-300 outline-none transition-colors focus:border-forest-400 focus:ring-2 focus:ring-forest-100'

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={inputClass} {...props} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${inputClass} resize-none`} {...props} />
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-xl bg-cream-200 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-all cursor-pointer ${
            value === o.value
              ? 'bg-cream-50 text-forest-700 shadow-soft'
              : 'text-ink-500 hover:text-ink-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean
  onClose?: () => void
  title?: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-900/40 backdrop-blur-[2px] sm:items-center animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`max-h-[88vh] w-full overflow-y-auto rounded-t-3xl bg-cream-50 p-5 shadow-lift sm:rounded-3xl animate-fade-up ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="font-display text-xl font-semibold text-ink-900">{title}</h2>
            {onClose && (
              <button
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1.5 text-ink-500 hover:bg-cream-200 cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center animate-fade-up">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-forest-50 text-forest-500">
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ink-500">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.2" />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function MacroPills({
  calories,
  protein,
  carbs,
  fat,
  compact,
}: {
  calories: number
  protein: number
  carbs: number
  fat: number
  compact?: boolean
}) {
  const pill = compact
    ? 'rounded-md px-1.5 py-0.5 text-[11px] font-semibold'
    : 'rounded-lg px-2 py-1 text-xs font-semibold'
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`${pill} bg-forest-100 text-forest-700`}>{calories} kcal</span>
      <span className={`${pill} bg-cream-200 text-ink-700`}>P {protein}g</span>
      <span className={`${pill} bg-cream-200 text-ink-700`}>C {carbs}g</span>
      <span className={`${pill} bg-cream-200 text-ink-700`}>F {fat}g</span>
    </div>
  )
}
