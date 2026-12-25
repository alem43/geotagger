import { Link, createFileRoute } from '@tanstack/react-router'
import LegalPage from '@/components/LegalPage'

export const Route = createFileRoute('/terms')({
  head: () => ({ meta: [{ title: 'Terms | Geotagger' }] }),
  component: Terms,
})

const CONTACT = 'begunicalem6@gmail.com'

function Terms() {
  return (
    <LegalPage title="Terms" updated="25 December 2026">
      <h2>Who we are</h2>
      <p>
        Geotagger is a free geography game run by Alem Begunić, Tešanj, Bosnia
        and Herzegovina. Contact: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        By creating an account you agree to these terms.
      </p>

      <h2>Who can use it</h2>
      <p>
        You need to be at least 16 to create an account. Keep your password to
        yourself; you are responsible for what happens under your account.
      </p>

      <h2>What you add</h2>
      <p>
        You choose the places you pin and the profile picture you upload. Only
        upload a picture you have the right to use, and don&rsquo;t pin places
        to expose someone&rsquo;s home or private life. Street photos come from
        Mapillary and stay under Mapillary&rsquo;s licence. You can delete your
        account and everything you added at any time from your profile page.
      </p>

      <h2>Fair play</h2>
      <p>
        Don&rsquo;t break the law, harass anyone, try to get into other
        accounts, or overload or attack the service. We may remove content or
        close accounts that do.
      </p>

      <h2>The service</h2>
      <p>
        Geotagger is provided &ldquo;as is&rdquo;. We try to keep it running and
        accurate, but we can&rsquo;t promise it will always be available or
        error-free, and we may change or stop features. Nothing in these terms
        limits liability that the law doesn&rsquo;t allow us to limit, or takes
        away rights you have as a consumer where you live.
      </p>

      <h2>Law</h2>
      <p>
        These terms are governed by the law of Bosnia and Herzegovina. If you
        are a consumer living elsewhere, you keep the protection of the
        mandatory laws of your country.
      </p>

      <h2>Changes</h2>
      <p>
        If these terms change, the date at the top changes too. See also the{' '}
        <Link to="/privacy">privacy policy</Link>.
      </p>
    </LegalPage>
  )
}
