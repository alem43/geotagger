import { createFileRoute, redirect } from '@tanstack/react-router'

// Old URL. The home page lives at "/" and picks the signed-in or signed-out view itself.
export const Route = createFileRoute('/homePage/homePageOut')({
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
})
