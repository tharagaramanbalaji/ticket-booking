import { useId, type SelectHTMLAttributes } from 'react'

type Option = string | { value: string; label: string }

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: Option[]
  hint?: string
}

/** A labelled choice from a short list, matching TextField. */
export function SelectField({ label, options, hint, className = '', ...props }: SelectFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <select
        id={id}
        aria-describedby={hint ? hintId : undefined}
        className="w-full rounded-lg border border-field bg-paper px-3 py-2.5 text-base outline-offset-2 disabled:border-rule disabled:bg-stock disabled:text-ink-soft"
        {...props}
      >
        {options.map((option) =>
          typeof option === 'string' ? (
            <option key={option}>{option}</option>
          ) : (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ),
        )}
      </select>
      {hint && (
        <p id={hintId} className="mt-1.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}
    </div>
  )
}
