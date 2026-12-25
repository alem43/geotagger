import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import Header from '@/components/Header'
import backgroundImage from '../images/background-image.png'
import backgroundImageBig from '../images/background-image-bigscreen.png'
import geotaggerLogo from '../images/geotagger-logo.svg'
import logoBig from '../images/logo-big.png'
import geotaggerPattern from '../images/geotagger-patern.png'

export default function AuthShell({
  title,
  intro,
  children,
}: {
  title: string
  intro: string
  children: ReactNode
}) {
  return (
    <>
      <div className="xl:hidden w-full">
        <Header />
      </div>
      <main>
        <div
          style={{ backgroundImage: `url(${backgroundImage})` }}
          className="bg-cover bg-center xl:p-0 px-8.75 max-w-360 mx-auto flex justify-center h-screen"
        >
          <div className="flex w-full bg-white max-w-86 sm:max-w-118.75 md:max-w-137.5 lg:max-w-156.25 xl:max-w-155 xl:h-screen xl:rounded-none xl:mx-0 rounded-4xl xl:pt-11.5 xl:pl-17.5 gap-28 flex-col box-shadow max-h-max xl:max-h-screen mt-44.75 xl:mt-0">
            <Link to="/" className="hidden xl:block">
              <img
                src={geotaggerLogo}
                alt="Geotagger logo"
                className="cursor-pointer w-full max-w-42.75"
              />
            </Link>
            <div className="flex flex-col items-center w-max max-w-full px-7.5 py-5 xl:pl-10.5 mx-auto">
              <div className="flex flex-col gap-2 xl:gap-4 items-center-safe mb-4">
                <h2 className="header-h4 text-[2.188rem] text-dark xl:text-[3.0625rem] text-center">
                  {title}
                </h2>
                <p
                  className="body-p text-center xl:max-w-100 xl:mb-4"
                  style={{ color: `#322D38` }}
                >
                  {intro}
                </p>
              </div>
              {children}
              <Link
                to="/privacy"
                className="body-p text-dark text-[0.75rem] underline mt-4"
              >
                Privacy policy
              </Link>
            </div>
          </div>
          <div
            className="relative w-full h-screen xl:flex justify-center-safe items-center-safe bg-cover bg-center hidden"
            style={{ backgroundImage: `url(${backgroundImageBig})` }}
          >
            <img src={logoBig} alt="" />
            <img
              src={geotaggerPattern}
              alt=""
              className="absolute top-0 left-0 w-full h-full"
            />
          </div>
        </div>
      </main>
    </>
  )
}
