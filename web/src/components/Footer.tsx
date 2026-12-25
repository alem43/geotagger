import { Link } from '@tanstack/react-router'
import logoFooter from '../images/logo-footer.svg'
import logoFooterFull from '../images/footer-logo-full.svg'

const Footer = () => {
  return (
    <footer className="rounded-t-4xl gradient-footer">
      <div className="flex flex-wrap justify-between items-center-safe gap-x-6 gap-y-2 max-w-360 mx-auto px-10.5 xl:pl-18 xl:pr-17.5 py-4 min-h-16.25">
        <picture>
          <source media="(min-width: 1280px)" srcSet={logoFooterFull} />
          <img src={logoFooter} alt="Geotagger" />
        </picture>
        <nav aria-label="Legal" className="flex gap-4">
          <Link to="/privacy" className="text-footer underline">
            Privacy
          </Link>
          <Link to="/terms" className="text-footer underline">
            Terms
          </Link>
          <a
            href="mailto:begunicalem6@gmail.com"
            className="text-footer underline"
          >
            Contact
          </a>
        </nav>
        <p className="text-footer">All Rights Reserved | paroot.io</p>
      </div>
    </footer>
  )
}

export default Footer
