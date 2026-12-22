import { useState } from 'react'
import { Link } from 'react-router-dom'
import '@fontsource-variable/geist/wght.css'
import '../assets/landing/public.css'
import '../assets/landing/style.css'
import appIcon from '../assets/landing/favicon-192.png'
import hand from '../assets/landing/Hand.webp'
import homeLight from '../assets/landing/Home_White.webp'
import homeDark from '../assets/landing/Home_Dark.webp'
import mapDark from '../assets/landing/Karte_Dark.webp'
import sosDark from '../assets/landing/SOS_Dark.webp'
import appStoreBadge from '../assets/landing/Download_on_the_App_Store_Badge_DE_RGB_wht_092917.svg'
import googlePlayBadge from '../assets/landing/lockup_Google_Play_CMYK_color_horizontal_688x140px.png'
import { ColorSchemeToggle } from '../components/ColorSchemeToggle'

const formattedDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())

const currentDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1)

const ICONS = {
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  list: 'M9 7h11M9 17h11M4 7l1.2 1.2L7.5 6M4 17l1.2 1.2L7.5 16',
  quiz: 'M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10zM12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  chevron: 'M9 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  route: 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  chat: 'M4 5h16v11H9l-5 4z',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
} as const

function Icon({ name, className }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

function Phone({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`lp-phone ${className}`}>
      <div className="lp-screen">{children}</div>
    </div>
  )
}

function Today({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`lp-today ${dark ? 'lp-today-dark' : ''}`} aria-label="Aktuelles Datum">
      <strong>Heute</strong>
      <span>{currentDate}</span>
    </div>
  )
}

function StoreBadges() {
  return (
    <div className="lp-stores">
      <div className="lp-store lp-store-apple" aria-label="Laden im Apple App Store">
        <img src={appStoreBadge} width="180" height="60" alt="Laden im App Store" />
      </div>
      <div className="lp-store lp-store-google" aria-label="Bei Google Play erhältlich">
        <img src={googlePlayBadge} width="206" height="42" alt="Google Play" />
      </div>
    </div>
  )
}

function FeatureCard({ id, title, lead, points, note, wide, children }: {
  id?: string
  wide?: boolean
  title: string
  lead: string
  points: string[]
  note?: string
  children: React.ReactNode
}) {
  return (
    <article className={`lp-card ${wide ? 'lp-card-wide' : ''}`} id={id}>
      <div className="lp-card-text">
        <h3>{title}</h3>
        <p className="lp-card-lead">{lead}</p>
        <ul className="lp-bullets">
          {points.map(point => <li key={point}><span><Icon name="check" /></span>{point}</li>)}
        </ul>
        {note && <p className="lp-card-note">{note}</p>}
      </div>
      <div className="lp-mock" aria-hidden="true">{children}</div>
    </article>
  )
}

const NAV = [
  { href: '#funktionen', label: 'Funktionen' },
  { href: '#ablauf', label: 'So geht’s' },
  { href: '#sicherheit', label: 'Sicherheit' },
  { href: '#fragen', label: 'Fragen' },
]

const FAQ = [
  {
    q: 'Wann kann ich die App herunterladen?',
    a: 'Die App wird rechtzeitig vor der Wallfahrt für iOS und Android bereitgestellt. Den Download-Link findest du dann auf dieser Seite.',
  },
  {
    q: 'Brauche ich zwingend ein Konto?',
    a: 'Nein. Programm, Karte und einige Werkzeuge kannst du auch als Gast nutzen. Für persönliche Gruppeninfos, Chat und Benachrichtigungen ist ein Konto erforderlich.',
  },
  {
    q: 'Funktioniert die App auch ohne Internet?',
    a: 'Bereits geladene Inhalte und lokale Werkzeuge bleiben teilweise verfügbar. Für neue Durchsagen, Chatnachrichten und aktuelle Änderungen braucht die App eine Verbindung.',
  },
  {
    q: 'Wie werden meine Daten geschützt?',
    a: 'Die App verarbeitet nur Daten, die für Organisation, Kommunikation und Sicherheit nötig sind. Standortdaten werden nur mit deiner Zustimmung genutzt. Einzelheiten findest du in der Datenschutzerklärung.',
  },
]

export function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="pub lp">
      <a className="lp-skip" href="#main">Zum Inhalt springen</a>

      <header className="lp-header">
        <div className="lp-wrap">
          <div className="lp-nav">
            <a className="pub-logo" href="#top" aria-label="Rom 2028 Startseite">
              <img src={appIcon} width="32" height="32" alt="" />
              <span>Rom 2028</span>
            </a>
            <nav className="lp-nav-links" aria-label="Hauptnavigation">
              {NAV.map(item => <a key={item.href} href={item.href}>{item.label}</a>)}
              <Link to="/login">Teambereich</Link>
            </nav>
            <div className="lp-nav-end">
              <a className="pub-pill" href="#download">Zur App</a>
              <button
                className="lp-menu-btn"
                type="button"
                aria-label={menuOpen ? 'Menü schließen' : 'Menü öffnen'}
                aria-expanded={menuOpen}
                aria-controls="lp-mobile-menu"
                onClick={() => setMenuOpen(open => !open)}
              >
                <span /><span />
              </button>
            </div>
          </div>
          <nav id="lp-mobile-menu" className="lp-mobile-menu" aria-label="Mobile Navigation" hidden={!menuOpen}>
            {NAV.map(item => <a key={item.href} href={item.href} onClick={closeMenu}>{item.label}</a>)}
            <a href="#download" onClick={closeMenu}>Zur App</a>
            <Link to="/login" onClick={closeMenu}>Teambereich</Link>
            <ColorSchemeToggle className="lp-scheme" />
          </nav>
        </div>
      </header>

      <main id="main">
        <div className="lp-wrap">
          <section className="lp-hero" id="top">
            <div className="lp-hero-copy">
              <h1 className="lp-h1">Gemeinsam unterwegs.<br />Alles dabei.</h1>
              <p className="lp-lead">Programm, Treffpunkte, deine Gruppe und schnelle Hilfe im Notfall – Rom 2028 bringt alles zusammen, was du auf der Wallfahrt brauchst.</p>
              <StoreBadges />
              <ul className="lp-checks">
                <li><span><Icon name="check" /></span>Auch als Gast nutzbar</li>
                <li><span><Icon name="check" /></span>Für iOS und Android</li>
                <li><span><Icon name="check" /></span>SOS immer erreichbar</li>
              </ul>
              <p className="lp-note">Veröffentlichung vor der Wallfahrt nach Rom 2028.</p>
            </div>

            <div className="lp-hero-panel" aria-label="Vorschau der Rom 2028 App">
              <div className="lp-hand">
                <Phone>
                  <img className="lp-light-only" src={homeLight} width="1178" height="2442" alt="Startseite der Rom 2028 App mit nächstem Termin und Schnellzugriffen" />
                  <img className="lp-dark-only" src={homeDark} width="1178" height="2437" alt="" aria-hidden="true" />
                  <div className="lp-light-only"><Today /></div>
                  <div className="lp-dark-only"><Today dark /></div>
                </Phone>
                <img className="lp-hand-img" src={hand} width="2016" height="2292" alt="" aria-hidden="true" />
              </div>
            </div>
          </section>

          <section className="lp-section" id="funktionen">
            <div className="lp-intro">
              <span className="pub-chip">Funktionen</span>
              <h2 className="lp-h2">Weniger suchen.<br />Mehr erleben.</h2>
              <p>Die wichtigen Informationen deiner Wallfahrt sind dort, wo du sie brauchst: direkt auf deinem Smartphone.</p>
            </div>

            <div className="lp-cards">
              <FeatureCard
                title="Dein Tag auf einen Blick"
                lead="Alles Wichtige für heute gleich beim Öffnen."
                points={[
                  'Durchsagen nach Wichtigkeit: Info, Wichtig, Kritisch',
                  'Manche Durchsagen musst du bestätigen',
                  'Nächster Termin und eigene Schnellzugriffe',
                  'Kalender-Abo und automatische Erinnerungen',
                ]}
              >
                <div className="mk">
                  <div className="mk-box mk-ann">
                    <div><b>Abfahrt später<span className="mk-tag mk-tag-warn">Wichtig</span></b><span>Treffpunkt bleibt gleich.</span></div>
                    <i className="mk-btn">Bestätigen</i>
                  </div>
                  <div className="mk-box mk-ann">
                    <div><b>Gemeinsames Abendgebet<span className="mk-tag">Info</span></b><span>Heute um 20:00 Uhr.</span></div>
                  </div>
                  <div className="mk-box mk-ann">
                    <div><b>Hitze: viel trinken<span className="mk-tag mk-tag-crit">Kritisch</span></b><span>Such Schatten, wann immer es geht.</span></div>
                    <i className="mk-btn">Bestätigen</i>
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                title="Programm und Termine"
                lead="Wann, wo und wie es weitergeht."
                points={[
                  'Tagesprogramm mit Ort und Minikarte',
                  'Mit „Route starten“ geht es direkt los',
                  'Gruppenleitungen legen Termine für ihre Gruppe an',
                  'Homescreen-Widgets, zum Beispiel Countdown und nächster Termin',
                ]}
              >
                <div className="mk">
                  <div className="mk-box mk-event">
                    <small><i />Heute · 15:30 Uhr</small>
                    <b>Treffen der Gruppe</b>
                    <span>Piazza del Popolo</span>
                    <div className="mk-minimap"><em /></div>
                    <i className="mk-btn mk-btn-dark"><Icon name="route" />Route starten</i>
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                title="Rom sicher entdecken"
                lead="Wasser, Schatten, Medizin: finde, was du unterwegs brauchst."
                points={[
                  'Filter für Wasser, Medizin, Schatten, Transport und Spirituelles',
                  'Rund 1.700 Trinkbrunnen, immer offline verfügbar',
                  'Fußweg-Navigation mit Standort und Kompass',
                ]}
              >
                <div className="mk-map"><img src={mapDark} width="1178" height="2437" loading="lazy" alt="" /></div>
              </FeatureCard>

              <FeatureCard
                title="Mehr als nur ein Programm"
                lead="Unterwegs gut begleitet."
                points={[
                  'Quiz-Tour: Stationen per GPS, mit Rangliste',
                  'Packliste mit eigenen Einträgen',
                  'Lieder, Texte und Gebete, auch offline lesbar',
                  'Info und Tipps zu Rom',
                  'Feedback und Fundsachen melden',
                ]}
              >
                <div className="mk">
                  <div className="mk-box mk-list">
                    {([
                      ['list', 'Packliste'],
                      ['quiz', 'Quiz Tour Rom'],
                      ['music', 'Lieder & Texte'],
                      ['info', 'Info & Tipps'],
                      ['flag', 'Feedback & Fundsachen'],
                    ] as const).map(([icon, label]) => (
                      <div className="mk-row" key={label}>
                        <span className="mk-ico"><Icon name={icon} /></span>
                        <div><b>{label}</b></div>
                        <Icon name="chevron" className="mk-chev" />
                      </div>
                    ))}
                  </div>
                </div>
              </FeatureCard>

              <FeatureCard
                wide
                title="Persönlich und privat"
                lead="Die App richtet sich nach dir."
                points={[
                  '4 Farbstile, Hell oder Dunkel, 4 App-Icons',
                  'Tab-Leiste frei sortierbar',
                  'Schutz der App mit Face ID',
                  'Anmeldung per E-Mail, Google, Apple, Passkey oder als Gast',
                  'Konto jederzeit selbst löschen',
                  'Push einstellbar, Notfallmeldungen immer aktiv',
                ]}
              >
                <div className="mk">
                  <div className="mk-box mk-set">
                    <div><b>Farbstil</b><span className="mk-dots"><i /><i /><i /><i /></span></div>
                    <div><b>Darstellung</b><span className="mk-seg"><em>Hell</em><em className="on">Dunkel</em></span></div>
                    <div><b>Schutz mit Face ID</b><span className="mk-switch on" /></div>
                    <div><b>Push-Benachrichtigungen</b><span className="mk-switch on" /></div>
                  </div>
                </div>
              </FeatureCard>
            </div>
          </section>

          <section className="lp-section" id="ablauf">
            <div className="lp-intro">
              <span className="pub-chip">Ablauf</span>
              <h2 className="lp-h2">So geht’s</h2>
              <p>Kein komplizierter Start: App laden, Gruppe verbinden, losziehen.</p>
            </div>
            <div className="lp-steps">
              <div className="lp-step">
                <span className="lp-num">1</span>
                <h3>App laden</h3>
                <p>Rom 2028 für iOS oder Android installieren. Programm und Karte nutzt du auch als Gast.</p>
              </div>
              <div className="lp-step">
                <span className="lp-num">2</span>
                <h3>Mit deiner Gruppe verbinden</h3>
                <p>Tritt mit dem Beitrittscode deiner Gruppe bei und erhalte Durchsagen und deine persönliche Notfallkarte.</p>
              </div>
              <div className="lp-step">
                <span className="lp-num">3</span>
                <h3>Gemeinsam nach Rom</h3>
                <p>Programm, Treffpunkte und Hilfe sind unterwegs immer griffbereit.</p>
              </div>
            </div>
          </section>

          <section className="lp-safety" id="sicherheit">
            <div className="lp-safety-copy">
              <span className="pub-chip" style={{ background: 'rgb(var(--c-surface-strong))' }}>Sicherheit</span>
              <h2 className="lp-h2">Hilfe ist nur einen Schritt entfernt.</h2>
              <p>Wenn etwas ist, erreicht deine Meldung sofort die richtigen Leute.</p>
              <ul className="lp-checks">
                <li><span><Icon name="check" /></span>SOS per Wisch-Geste: verirrt, unwohl oder jemand braucht Hilfe</li>
                <li><span><Icon name="check" /></span>Zusätzlich ein Button für die 112</li>
                <li><span><Icon name="check" /></span>Dein Standort geht mit. Der Alarm erreicht sofort Organisationsteam und Sanitätsdienst (Malteser)</li>
                <li><span><Icon name="check" /></span>Den Status deiner Meldung siehst du in der App</li>
                <li><span><Icon name="check" /></span>Digitale Notfallkarte</li>
                <li><span><Icon name="check" /></span>„Alle da?“: Die Leitung startet den Check, alle bestätigen mit einem Tipp. Wer Hilfe braucht, schreibt direkt der Leitung</li>
              </ul>
              <small className="lp-safety-note">SOS braucht eine Internetverbindung.</small>
            </div>
            <div className="lp-safety-phone">
              <Phone>
                <img src={sosDark} width="1178" height="2435" loading="lazy" alt="SOS- und Hilfeansicht der Rom 2028 App" />
              </Phone>
            </div>
          </section>

          <section className="lp-section" id="fragen">
            <div className="lp-intro">
              <span className="pub-chip">FAQ</span>
              <h2 className="lp-h2">Noch Fragen?</h2>
              <p className="lp-faq-contact">Die wichtigsten Antworten findest du hier. Sonst schreib uns an <a href="mailto:delta.corelabs@gmail.com">delta.corelabs@gmail.com</a>.</p>
            </div>
            <div className="lp-faq">
              {FAQ.map((item, index) => (
                <details key={item.q} open={index === 0}>
                  <summary>{item.q}<i aria-hidden="true" /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="lp-cta" id="download">
            <div className="lp-cta-copy">
              <h2>Rom beginnt nicht erst mit der Ankunft.</h2>
              <p>Bereite dich vor, bleib verbunden und hab unterwegs alles Wichtige bei dir.</p>
              <div className="lp-cta-stores">
                <div className="lp-cta-btn">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" /></svg>
                  App Store
                </div>
                <div className="lp-cta-btn">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3.5l14 8.5-14 8.5z" /></svg>
                  Google Play
                </div>
              </div>
              <p className="lp-cta-note">Die Store-Links werden ergänzt, sobald die App verfügbar ist.</p>
            </div>
            <div className="lp-cta-phone">
              <Phone>
                <img src={homeDark} width="1178" height="2437" loading="lazy" alt="Dunkle Startansicht der Rom 2028 App" />
                <Today dark />
              </Phone>
            </div>
          </section>
        </div>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-footer-row">
            <a className="pub-logo" href="#top">
              <img src={appIcon} width="32" height="32" alt="" />
              <span>Rom 2028</span>
            </a>
            <nav className="lp-footer-links" aria-label="Fußzeile">
              {NAV.map(item => <a key={item.href} href={item.href}>{item.label}</a>)}
              <Link to="/login">Teambereich</Link>
              <Link to="/datenschutz">Datenschutz</Link>
              <Link to="/impressum">Impressum</Link>
            </nav>
            <div className="lp-footer-end">
              <a href="https://www.instagram.com/delta.corelabs" target="_blank" rel="noopener noreferrer">Instagram ↗</a>
              <ColorSchemeToggle className="w-[132px]" />
            </div>
          </div>
          <div className="lp-footer-sub">
            <span>© {new Date().getFullYear()} Rom 2028</span>
            <span>Dein digitaler Begleiter für eine gemeinsame Reise.</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
