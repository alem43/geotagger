import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/homePage/homePageIn')({
  beforeLoad: () => {
    throw redirect({ to: '/' })
  },
})
