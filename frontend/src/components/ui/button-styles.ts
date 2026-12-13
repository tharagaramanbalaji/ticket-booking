type Variant = 'primary' | 'quiet'
type Size = 'md' | 'sm'

const variants: Record<Variant, string> = {
  primary: 'border border-transparent bg-brand text-white hover:bg-brand-dark disabled:bg-rule disabled:text-ink-soft',
  quiet:
    'border border-field bg-paper text-ink hover:border-ink hover:bg-stock disabled:border-rule disabled:text-ink-soft',
}

const sizes: Record<Size, string> = {
  md: 'px-5 py-2.5',
  sm: 'px-3.5 py-1.5 text-sm',
}

export type ButtonVariant = Variant
export type ButtonSize = Size

/** Shared button appearance so buttons and button-styled links match in height, hover, and press feedback. */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className = '',
}: {
  variant?: Variant
  size?: Size
  className?: string
} = {}) {
  return `inline-flex items-center justify-center rounded-lg font-semibold no-underline transition-[color,background-color,border-color,scale] duration-150 ease-snap not-disabled:active:scale-[0.97] disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`
}
