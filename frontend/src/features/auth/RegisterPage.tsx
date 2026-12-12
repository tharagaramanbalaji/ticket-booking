import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AdmissionTicket } from '../../components/layout/AdmissionTicket'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { ApiError } from '../../services/api-client'
import { useAuth } from './auth-context'
import { checkEmail, checkName, checkNewPassword, fieldErrors } from './validation'

interface Errors {
  name?: string
  email?: string
  password?: string
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {
      name: checkName(name),
      email: checkEmail(email),
      password: checkNewPassword(password),
    }
    setErrors(found)
    setFailure(undefined)
    if (found.name || found.email || found.password) return

    setBusy(true)
    try {
      await register(name.trim(), email.trim(), password)
      navigate('/', { replace: true })
    } catch (error) {
      setBusy(false)
      if (!(error instanceof ApiError)) {
        setFailure('Something went wrong. Please try again.')
      } else if (error.code === 'EMAIL_ALREADY_REGISTERED') {
        setErrors({ email: error.message })
      } else if (error.code === 'VALIDATION_ERROR') {
        setErrors(fieldErrors(error.details))
      } else {
        setFailure(error.message)
      }
    }
  }

  return (
    <AdmissionTicket title="Create your Sabha account">
      <form noValidate onSubmit={submit} className="space-y-5">
        {failure && <Alert>{failure}</Alert>}
        <TextField
          label="Name"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint="Use 8 to 128 characters."
        />
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
      <p className="mt-6 text-ink-soft">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-ink underline">
          Log in
        </Link>
      </p>
    </AdmissionTicket>
  )
}
