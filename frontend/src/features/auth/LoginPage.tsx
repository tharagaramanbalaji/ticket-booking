import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { AdmissionTicket } from '../../components/layout/AdmissionTicket'
import { ApiError } from '../../services/api-client'
import { useAuth } from './auth-context'
import { checkEmail } from './validation'

interface Errors {
  email?: string
  password?: string
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<string>()
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {
      email: checkEmail(email),
      password: password ? undefined : 'Enter your password.',
    }
    setErrors(found)
    setFailure(undefined)
    if (found.email || found.password) return

    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate('/', { replace: true })
    } catch (error) {
      setPassword('')
      setFailure(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }

  return (
    <AdmissionTicket title="Log in to Sabha">
      <form noValidate onSubmit={submit} className="space-y-5">
        {failure && <Alert>{failure}</Alert>}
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
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
      <p className="mt-6 text-ink-soft">
        New here?{' '}
        <Link to="/register" className="font-semibold text-ink underline">
          Create an account
        </Link>
      </p>
    </AdmissionTicket>
  )
}
