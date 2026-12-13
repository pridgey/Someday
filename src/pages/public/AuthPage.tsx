import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, LoaderCircle, MailCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { friendlyError } from '../../lib/pocketbase'
import { Logo } from '../../components/Logo'

type Mode = 'login' | 'signup' | 'reset'

const copy: Record<Mode, { title: string; lede: string; submit: string }> = {
  login: {
    title: 'Welcome back.',
    lede: 'Sign in to your someday list.',
    submit: 'Sign in',
  },
  signup: {
    title: 'Start your list.',
    lede: 'Track what you want, save for it, and share a gift link when people ask.',
    submit: 'Create account',
  },
  reset: {
    title: 'Forgot your password?',
    lede: 'Enter your email and we’ll send you a link to set a new one.',
    submit: 'Send reset link',
  },
}

/** Only allow in-app redirects after sign-in. */
function safeNext(value: string | null): string {
  if (value && value.startsWith('/app') && !value.startsWith('//')) return value
  return '/app'
}

export function AuthPage({ mode }: { mode: Mode }) {
  const { signIn, signUp, requestReset } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const text = copy[mode]

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (mode === 'signup' && password.length < 8) {
      setError('Use at least 8 characters for your password.')
      return
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(email, password)
        navigate(safeNext(params.get('next')), { replace: true })
      } else if (mode === 'signup') {
        await signUp(name, email, password)
        navigate('/app', { replace: true })
      } else {
        await requestReset(email)
        setSent(true)
      }
    } catch (caught) {
      setError(friendlyError(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-top">
        <Link to="/" aria-label="Someday home">
          <Logo />
        </Link>
      </header>

      <main className="auth-card card">
        {sent ? (
          <div className="auth-sent">
            <span className="auth-sent-icon">
              <MailCheck size={22} />
            </span>
            <h1>Check your inbox.</h1>
            <p>
              If there’s an account for <strong>{email}</strong>, a reset link is on its way. It can take a
              minute or two.
            </p>
            <Link className="button ghost" to="/login">
              <ArrowLeft size={16} /> Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1>{text.title}</h1>
            <p className="auth-lede">{text.lede}</p>

            <form className="form auth-form" onSubmit={handleSubmit} noValidate={false}>
              {error && (
                <div className="form-error" role="alert">
                  {error}
                </div>
              )}

              {mode === 'signup' && (
                <label className="field">
                  <span className="field-label">Your name</span>
                  <input
                    className="text-input"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    placeholder="Shown on gift links, e.g. “Taylor”"
                    maxLength={60}
                    required
                  />
                </label>
              )}

              <label className="field">
                <span className="field-label">Email</span>
                <input
                  className="text-input"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  autoFocus={mode !== 'signup'}
                />
              </label>

              {mode !== 'reset' && (
                <label className="field">
                  <span className="field-label auth-label-row">
                    Password
                    {mode === 'login' && (
                      <Link className="auth-inline-link" to="/reset">
                        Forgot it?
                      </Link>
                    )}
                  </span>
                  <input
                    className="text-input"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    minLength={mode === 'signup' ? 8 : undefined}
                    required
                  />
                  {mode === 'signup' && <span className="field-hint">At least 8 characters.</span>}
                </label>
              )}

              <button className="button primary auth-submit" type="submit" disabled={busy}>
                {busy && <LoaderCircle size={16} className="spin" />}
                {text.submit}
              </button>
            </form>

            <p className="auth-switch">
              {mode === 'login' && (
                <>
                  New to Someday? <Link to="/signup">Create an account</Link>
                </>
              )}
              {mode === 'signup' && (
                <>
                  Already have an account? <Link to="/login">Sign in</Link>
                </>
              )}
              {mode === 'reset' && (
                <>
                  Remembered it? <Link to="/login">Sign in</Link>
                </>
              )}
            </p>
          </>
        )}
      </main>
    </div>
  )
}
