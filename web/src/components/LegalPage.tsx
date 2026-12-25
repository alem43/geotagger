import type { ReactNode } from 'react'
import Header from '@/components/Header'
import Footer from '@/components/Footer'

export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-180 px-8.75 mt-12 mb-21.75">
        <h1 className="header-h4 text-[2.1875rem] xl:text-[3.0625rem] text-primary">
          {title}
        </h1>
        <p className="body-p text-dark text-[0.875rem] mt-2">
          Last updated: {updated}
        </p>
        <div className="legal-body mt-8 flex flex-col gap-4 body-p text-dark">
          {children}
        </div>
      </main>
      <Footer />
    </>
  )
}
