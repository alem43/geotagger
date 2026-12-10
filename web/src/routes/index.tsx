import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import HomePageIn from '@/components/HomePageIn'
import HomePageOut from '@/components/HomePageOut'

export const Route = createFileRoute('/')({ component: App })

function App() {
  const { isSignedIn } = useAuth()

  // Wakes the API (Render free instances sleep) while the visitor reads the page.
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/health`).catch(() => {})
  }, [])

  return isSignedIn ? <HomePageIn /> : <HomePageOut />
}
