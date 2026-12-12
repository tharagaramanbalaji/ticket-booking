import { useId, type InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  error?: string
  hint?: string
}

/** A labelled input whose error is read out together with the field. */
export function TextField({ label, error, hint, className = '', ...props }: TextFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        className={`w-full rounded-lg border bg-paper px-3 py-2.5 text-base outline-offset-2 placeholder:text-ink-soft/80 disabled:bg-stock disabled:text-ink-soft ${
          error ? 'border-brand' : 'border-field'
        }`}
        {...props}
      />
      {message && (
        <p id={messageId} className={`mt-1.5 text-sm ${error ? 'font-semibold text-brand-dark' : 'text-ink-soft'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
