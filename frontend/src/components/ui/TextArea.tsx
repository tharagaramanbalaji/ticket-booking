import { useId, type TextareaHTMLAttributes } from 'react'

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
  error?: string
}

/** A labelled box for longer text, matching TextField. */
export function TextArea({ label, error, className = '', ...props }: TextAreaProps) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? messageId : undefined}
        className={`w-full rounded-lg border bg-paper px-3 py-2.5 text-base outline-offset-2 ${
          error ? 'border-brand' : 'border-field'
        }`}
        {...props}
      />
      {error && (
        <p id={messageId} className="mt-1.5 text-sm font-semibold text-brand-dark">
          {error}
        </p>
      )}
    </div>
  )
}
