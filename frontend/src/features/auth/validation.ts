export function checkEmail(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.'
  // The server checks the address properly; this only catches obvious slips early.
  if (!/^\S+@\S+$/.test(email.trim())) return 'Enter an email address like name@example.com.'
}

export function checkName(name: string): string | undefined {
  if (!name.trim()) return 'Enter your name.'
  if (name.trim().length > 100) return 'Use at most 100 characters.'
}

export function checkNewPassword(password: string): string | undefined {
  if (!password) return 'Enter a password.'
  if (password.length < 8) return 'Use at least 8 characters.'
  if (password.length > 128) return 'Use at most 128 characters.'
}

interface FieldProblem {
  field: string
  message: string
}

/** Turn the server's list of invalid fields into messages keyed by form field. */
export function fieldErrors(details: unknown): Record<string, string> {
  const fields = (details as { fields?: FieldProblem[] } | null)?.fields ?? []
  return Object.fromEntries(fields.map(({ field, message }) => [field.replace(/^body\./, ''), message]))
}
