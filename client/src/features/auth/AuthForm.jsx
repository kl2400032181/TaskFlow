import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
  UserRound,
  Workflow,
} from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import useAuth from './useAuth'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function AuthForm({ mode }) {
  const isRegister = mode === 'register'
  const { isLoading, login, register, user } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (isLoading) {
    return (
      <main className="auth-page" role="status" aria-live="polite">
        <span className="auth-loading">
          <LoaderCircle aria-hidden="true" className="auth-spinner" size={20} />
          Checking your session…
        </span>
      </main>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => {
      const next = { ...current }
      delete next[name]
      return next
    })
    setFormError('')
  }

  function validate() {
    const errors = {}
    if (isRegister && !values.name.trim()) {
      errors.name = 'Enter your name.'
    }
    if (!values.email.trim()) {
      errors.email = 'Enter your email address.'
    } else if (!emailPattern.test(values.email.trim())) {
      errors.email = 'Enter a valid email address.'
    }
    if (!values.password) {
      errors.password = 'Enter your password.'
    } else if (isRegister && values.password.length < 8) {
      errors.password = 'Use at least 8 characters.'
    }
    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const errors = validate()
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const email = values.email.trim().toLowerCase()
      if (isRegister) {
        await register({
          name: values.name.trim(),
          email,
          password: values.password,
        })
      } else {
        await login({ email, password: values.password })
      }
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const backendMessage = error.response?.data?.message
      setFormError(
        typeof backendMessage === 'string'
          ? backendMessage
          : isRegister
            ? 'Unable to create your account. Please try again.'
            : 'Unable to sign in. Check your connection and try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const title = isRegister ? 'Create your account' : 'Welcome back'
  const submitLabel = isRegister ? 'Create account' : 'Sign in'

  return (
    <main className="auth-page">
      <div className="auth-content">
        <Link aria-label="TaskFlow home" className="brand-link auth-brand" to="/login">
          <span className="brand-mark">
            <Workflow aria-hidden="true" size={19} />
          </span>
          <span>TaskFlow</span>
        </Link>

        <section aria-labelledby="auth-title" className="auth-card">
          <p className="page-eyebrow">{isRegister ? 'Get started' : 'Your workspace'}</p>
          <h1 id="auth-title">{title}</h1>
          <p className="auth-description">
            {isRegister
              ? 'Create an account to bring your projects into focus.'
              : 'Sign in to continue to your projects and tasks.'}
          </p>

          <form
            aria-busy={isSubmitting}
            className="auth-form"
            noValidate
            onSubmit={handleSubmit}
          >
            {isRegister && (
              <div className="auth-field">
                <label className="auth-label" htmlFor="auth-name">
                  Name
                </label>
                <div className="auth-input-wrap">
                  <UserRound aria-hidden="true" className="auth-input-icon" size={18} />
                  <input
                    autoComplete="name"
                    className="auth-input"
                    id="auth-name"
                    name="name"
                    value={values.name}
                    onChange={handleChange}
                    aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                    aria-invalid={Boolean(fieldErrors.name)}
                    disabled={isSubmitting}
                    placeholder="Your name"
                    required
                  />
                </div>
                {fieldErrors.name && (
                  <span className="field-error" id="auth-name-error" role="alert">
                    {fieldErrors.name}
                  </span>
                )}
              </div>
            )}

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-email">
                Email
              </label>
              <div className="auth-input-wrap">
                <Mail aria-hidden="true" className="auth-input-icon" size={18} />
                <input
                  autoComplete="email"
                  className="auth-input"
                  id="auth-email"
                  name="email"
                  type="email"
                  value={values.email}
                  onChange={handleChange}
                  aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                  aria-invalid={Boolean(fieldErrors.email)}
                  disabled={isSubmitting}
                  placeholder="you@example.com"
                  required
                />
              </div>
              {fieldErrors.email && (
                <span className="field-error" id="auth-email-error" role="alert">
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-password">
                Password
              </label>
              <div className="auth-input-wrap">
                <KeyRound aria-hidden="true" className="auth-input-icon" size={18} />
                <input
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  className="auth-input auth-password-input"
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={values.password}
                  onChange={handleChange}
                  aria-describedby={
                    fieldErrors.password ? 'auth-password-error' : undefined
                  }
                  aria-invalid={Boolean(fieldErrors.password)}
                  disabled={isSubmitting}
                  placeholder={isRegister ? 'At least 8 characters' : 'Your password'}
                  required
                />
                <button
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="password-toggle"
                  disabled={isSubmitting}
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" size={18} />
                  ) : (
                    <Eye aria-hidden="true" size={18} />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <span className="field-error" id="auth-password-error" role="alert">
                  {fieldErrors.password}
                </span>
              )}
            </div>

            {formError && (
              <div className="form-error" aria-live="assertive" role="alert">
                {formError}
              </div>
            )}

            <button
              className="auth-submit"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? (
                <>
                  <LoaderCircle
                    aria-hidden="true"
                    className="auth-spinner"
                    size={18}
                  />
                  {isRegister ? 'Creating account…' : 'Signing in…'}
                </>
              ) : (
                <>
                  {submitLabel}
                  <ArrowRight aria-hidden="true" size={17} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : 'New to TaskFlow?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}

export default AuthForm
