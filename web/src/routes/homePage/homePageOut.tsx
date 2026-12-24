import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/homePage/homePageOut')({
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
})
