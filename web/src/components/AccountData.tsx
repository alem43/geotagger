import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuth } from '@/contexts/AuthContext'

const API = import.meta.env.VITE_API_URL

export default function AccountData() {
  const { setUser, setIsSignedIn } = useAuth()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const confirmRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
    else if (wasConfirming.current) deleteRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  const download = async () => {
    setMessage('')
    try {
      const res = await fetch(`${API}/me/export`, { credentials: 'include' })
      if (!res.ok) throw new Error(String(res.status))
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a')
      a.href = url
      a.download = 'geotagger-data.json'
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      setMessage("Couldn't download your data. Try again.")
    }
  }

  const remove = async () => {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch(`${API}/me`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) throw new Error(String(res.status))
      await navigate({ to: '/' })
      setUser(null)
      setIsSignedIn(false)
    } catch {
      setMessage("Couldn't delete your account. Try again.")
      setBusy(false)
    }
  }

  return (
    <section
      aria-labelledby="your-data-heading"
      className="flex flex-col gap-3 border-t border-[#619b8a33] pt-6"
    >
      <h2 id="your-data-heading" className="body-p-bold text-dark">
        Your data
      </h2>
      <p className="body-p text-dark text-[0.875rem]">
        Download a copy of your account, places and guesses, or delete your
        account and everything in it.
      </p>
      {confirming ? (
        <div
          role="group"
          aria-labelledby="delete-prompt"
          className="flex flex-col gap-3"
        >
          <p id="delete-prompt" className="body-p text-dark text-[0.875rem]">
            Permanently delete your account, your places, your guesses and your
            profile picture?
          </p>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => void remove()}
            disabled={busy}
            className="button-dark disabled:opacity-50"
          >
            {busy ? 'Deleting…' : 'Delete permanently'}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={busy}
            className="button-outline-dark"
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void download()}
            className="button-outline-dark"
          >
            Download my data
          </button>
          <button
            ref={deleteRef}
            type="button"
            onClick={() => setConfirming(true)}
            className="button-outline-dark"
          >
            Delete account
          </button>
        </div>
      )}
      {message && (
        <p className="body-p text-dark text-sm" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
