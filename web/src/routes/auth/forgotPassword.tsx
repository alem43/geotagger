import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import AuthShell from '@/components/AuthShell'

export const Route = createFileRoute('/auth/forgotPassword')({
  head: () => ({ meta: [{ title: 'Reset your password | Geotagger' }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL}/auth/forgot-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email }),
        },
      )
      if (res.ok) {
        setSent(true)
      } else {
        const body = await res.json().catch(() => null)
        setError(body?.error ?? "Couldn't send the email. Try again.")
      }
    } catch {
      setError('Network error. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell
      title="Forgot password"
      intro="Enter the email you signed up with and we'll send you a link to choose a new password."
    >
      {sent ? (
        <div className="flex flex-col gap-4 max-w-105" role="status">
          <p className="body-p text-dark">
            If an account uses <strong>{email}</strong>, a reset link is on its
            way. It works once and expires in 30 minutes. Check your spam folder
            if it doesn't arrive.
          </p>
          <Link to="/auth/signIn" className="text-primary">
            Back to sign in
          </Link>
        </div>
      ) : (
        <form
          onSubmit={submit}
          className="flex flex-col gap-4 max-w-105 xl:w-full"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="email" className="input-label-form">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              className="input-field-form"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="sign-in-primary disabled:opacity-50"
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <p className="text-red-700" role="alert">
            {error}
          </p>
          <Link to="/auth/signIn" className="text-primary">
            Back to sign in
          </Link>
        </form>
      )}
    </AuthShell>
  )
}
