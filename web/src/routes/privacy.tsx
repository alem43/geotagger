import { Link, createFileRoute } from '@tanstack/react-router'
import LegalPage from '@/components/LegalPage'

export const Route = createFileRoute('/privacy')({
  head: () => ({ meta: [{ title: 'Privacy policy | Geotagger' }] }),
  component: Privacy,
})

const CONTACT = 'begunicalem6@gmail.com'

function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="25 December 2026">
      <h2>Who is responsible</h2>
      <p>
        Geotagger is run by Alem Begunić, Tešanj, Bosnia and Herzegovina, who is
        the controller of the personal data described here. Contact:{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>

      <h2>What we store and why</h2>
      <ul>
        <li>
          <strong>Your account:</strong> email address, first and last name, a
          hashed password (never the password itself) and, if you add one, a
          profile picture. Before we save a picture we remove its embedded
          metadata, such as the location and camera details; only the rotation
          setting of JPEG photos is kept. Your picture can be opened by anyone
          who has its web address.
        </li>
        <li>
          <strong>Places you pin:</strong> the location, the street-level photo
          link we found for it, and when you added it. Other players see the
          photo; after they make their guess, they are shown the real location
          and its address.
        </li>
        <li>
          <strong>Your guesses:</strong> the location you guessed, how far it
          was from the real place, and when.
        </li>
        <li>
          <strong>Sign-in:</strong> a session cookie and a record of the session
          on our server, and a one-time code when you ask for a password reset.
        </li>
        <li>
          <strong>Security:</strong> our server keeps short-lived counters, in
          memory only, keyed by your IP address, your email address or your
          account, to block repeated failed sign-ins and other abuse. Our
          hosting providers also record IP addresses and browser details in
          request logs.
        </li>
      </ul>
      <p>
        We use your account, places and guesses to run the game for you
        (performance of a contract, GDPR Art. 6(1)(b)). We use IP addresses and
        the counters above to keep the service secure (legitimate interest, GDPR
        Art. 6(1)(f)). Bosnia and Herzegovina&rsquo;s Law on Personal Data
        Protection applies in the same way. We don&rsquo;t use analytics,
        advertising or tracking, and we don&rsquo;t sell your data.
      </p>

      <h2>Services that receive data</h2>
      <ul>
        <li>
          <strong>Vercel</strong> hosts the website and keeps request logs.
        </li>
        <li>
          <strong>Render</strong> hosts our API server and stores profile
          pictures.
        </li>
        <li>
          <strong>Turso</strong> hosts our database. Where its servers are and
          how it protects transfers is described in{' '}
          <a href="https://turso.tech/privacy-policy">
            Turso&rsquo;s privacy policy
          </a>
          .
        </li>
        <li>
          <strong>Resend</strong> sends password reset emails and receives your
          email address and first name when you ask for one. Resend stores data
          in the United States and keeps email logs for 30 days.
        </li>
        <li>
          <strong>Mapillary</strong> (part of Meta): when you pin a place, our
          server sends its coordinates to Mapillary to find a nearby photo.
          Photos in the game load from Mapillary&rsquo;s servers, so Mapillary
          receives your IP address and browser details.
        </li>
        <li>
          <strong>OpenStreetMap tiles</strong> from tile.openstreetmap.de, run
          by FOSSGIS e.V. in Germany: your browser loads the map images from
          them.
        </li>
        <li>
          <strong>Nominatim</strong>, run by the OpenStreetMap Foundation: after
          you guess, your browser sends the real location to Nominatim to show
          its address.
        </li>
        <li>
          <strong>Geoapify</strong>: while you pick a place to pin, your browser
          sends the marker&rsquo;s location to Geoapify to show its address.
        </li>
      </ul>
      <p>
        These services receive your IP address when your browser contacts them.
        Some are based outside your country, including in the United States.
        Vercel, Render and Resend are certified under the EU-US Data Privacy
        Framework, and Render and Resend also include the European
        Commission&rsquo;s standard contractual clauses in their data processing
        terms. Mapillary, Nominatim and Geoapify are covered by their own
        privacy policies.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>
          Your account, places, guesses and picture: until you delete your
          account.
        </li>
        <li>
          Sessions: 30 days. An expired session record is removed when it is
          next used, and all of them when you delete your account.
        </li>
        <li>Password reset codes: they expire after 30 minutes.</li>
        <li>Security counters: in memory only, for at most 60 minutes.</li>
        <li>
          Hosting request logs: as long as the privacy notices of{' '}
          <a href="https://vercel.com/legal/privacy-notice">Vercel</a> and{' '}
          <a href="https://render.com/privacy">Render</a> describe.
        </li>
      </ul>

      <h2>Your rights</h2>
      <p>
        You can download your data and delete your account from your profile
        page. Deleting it removes your account, places, guesses, sessions and
        profile picture. Guesses other players made on your places stay in their
        history, without the photo. You can also ask us for access, correction,
        restriction, or a copy of your data, or object to processing: email{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. We reply within one month.
      </p>
      <p>
        You can complain to a data protection authority: in Bosnia and
        Herzegovina, the Personal Data Protection Agency; in the EU, the
        authority in the country where you live or work.
      </p>

      <h2>Cookies</h2>
      <p>
        We use one cookie, named <strong>session</strong>, to keep you signed
        in. It is strictly necessary and is not used for tracking.
      </p>

      <h2>Children</h2>
      <p>Geotagger is not meant for anyone under 16.</p>

      <h2>Changes</h2>
      <p>
        If this policy changes, the date at the top changes too. See also the{' '}
        <Link to="/terms">terms</Link>.
      </p>
    </LegalPage>
  )
}
