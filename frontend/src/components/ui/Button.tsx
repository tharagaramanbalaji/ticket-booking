import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'quiet'

const variants: Record<Variant, string> = {
  primary:
    'bg-brand text-stock hover:bg-brand-dark disabled:bg-rule disabled:text-ink-soft',
  quiet:
    'border-2 border-ink text-ink hover:bg-ink hover:text-stock disabled:border-rule disabled:text-ink-soft',
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-[4px] px-5 py-2.5 font-semibold transition-colors duration-150 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
