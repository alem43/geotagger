import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import AuthShell from '@/components/AuthShell'
import { useAuth } from '@/contexts/AuthContext'

export const Route = createFileRoute('/auth/resetPassword')({
  head: () => ({
    meta: [
      { title: 'Choose a new password | Geotagger' },
      { name: 'robots', content: 'noindex' },
    ],
  }),
  component: RouteComponent,
})

function RouteComponent() {
  const navigate = useNavigate()
  const { setUser, setIsSignedIn } = useAuth()
  // null until read on the client; '' when the link has no token.
  const [token, setToken] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // The token travels in the URL fragment, which browsers never send to servers.
  // Read it once, then remove it from the address bar and history.
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.slice(1)).get(
      'token',
    )
    setToken(value ?? '')
    if (value) {
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token) return
    if (password.length < 8)
      return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError("Passwords don't match.")
    setError('')
    setBusy(true)
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/auth/reset-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ token, password }),
        },
      )
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setError(body?.error ?? "Couldn't change your password. Try again.")
        return
      }
      setUser(body)
      setIsSignedIn(true)
      navigate({ to: '/' })
    } catch {
      setError('Network error. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (token === '') {
    return (
      <AuthShell
        title="Link doesn't work"
        intro="Open the link from the email again, or ask for a new one."
      >
        <Link to="/auth/forgotPassword" className="text-primary">
          Send a new reset link
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="New password"
      intro="Choose a new password. You'll be signed out on other devices."
    >
      <form
        onSubmit={submit}
        className="flex flex-col gap-4 max-w-105 xl:w-full"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="input-label-form">
            New password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className="input-field-form"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="confirm" className="input-label-form">
            Confirm new password
          </label>
          <input
            id="confirm"
            type="password"
            autoComplete="new-password"
            className="input-field-form"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={busy || token === null}
          className="sign-in-primary disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Save new password'}
        </button>
        <p className="text-red-700" role="alert">
          {error}
        </p>
      </form>
    </AuthShell>
  )
}
