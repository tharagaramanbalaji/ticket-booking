export function checkEmail(email: string): string | undefined {
  if (!email.trim()) return 'Enter your email address.'
  // The server checks the address properly; this only catches obvious slips early.
  if (!/^\S+@\S+$/.test(email.trim())) return 'Enter an email address like name@example.com.'
}
