import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'quiet'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-rule disabled:text-ink-soft',
  quiet:
    'border border-field bg-paper text-ink hover:border-ink hover:bg-stock disabled:border-rule disabled:text-ink-soft',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-lg px-5 py-2.5 font-semibold transition-[color,background-color,border-color,scale] duration-150 ease-snap enabled:active:scale-[0.97] disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
