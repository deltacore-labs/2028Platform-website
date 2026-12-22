import { useState } from 'react'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { Link, useNavigate } from 'react-router-dom'
import { auth } from '../lib/firebase'
import { signInWithPasskey } from '../lib/passkey'
import '@fontsource-variable/geist/wght.css'
import '../assets/landing/public.css'
import appIcon from '../assets/landing/favicon-192.png'
import { ColorSchemeToggle } from '../components/ColorSchemeToggle'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [passkeyLoading, setPasskeyLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signInWithEmailAndPassword(auth, email, password)
      navigate('/admin')
    } catch {
      setError('Login fehlgeschlagen. Bitte E-Mail und Passwort prüfen.')
    } finally {
      setLoading(false)
    }
  }

  const handlePasskey = async () => {
    setError(null)
    setPasskeyLoading(true)
    try {
      await signInWithPasskey()
      navigate('/admin')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Passkey-Anmeldung fehlgeschlagen.'
      if (!msg.toLowerCase().includes('abgebrochen') && !msg.toLowerCase().includes('cancel')) {
        setError(msg)
      }
    } finally {
      setPasskeyLoading(false)
    }
  }

  const anyLoading = loading || passkeyLoading

  return (
    <div className="pub flex min-h-dvh flex-col">
      <header className="mx-auto flex h-[76px] w-full max-w-[1280px] items-center justify-between px-6">
        <Link to="/" className="pub-logo" aria-label="Zur Startseite">
          <img src={appIcon} width="32" height="32" alt="" />
          <span>Rom 2028</span>
        </Link>
        <ColorSchemeToggle className="w-[132px]" />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 text-center">
            <span className="pub-chip">Teambereich</span>
            <h1 className="mt-5 text-[44px] font-medium leading-none tracking-[-0.05em] text-ink">Anmelden</h1>
            <p className="mt-3 text-[16px] text-muted">Für Leitung, Organisation und Einsatzteam von Rom 2028.</p>
          </div>

          <div className="rounded-3xl bg-surface p-7 sm:p-8">
            <button
              type="button"
              onClick={handlePasskey}
              disabled={anyLoading}
              className="pub-pill w-full"
            >
              {passkeyLoading ? (
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="8" cy="8" r="4" />
                  <path d="M20 21v-1a4 4 0 0 0-4-4h-2" />
                  <path d="M16 11l1.5 1.5L20 10" />
                </svg>
              )}
              Mit Passkey anmelden
            </button>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-hairline-strong/60" />
              <span className="text-[12px] font-medium uppercase tracking-[0.4px] text-muted">oder</span>
              <div className="h-px flex-1 bg-hairline-strong/60" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-[13px] font-medium text-ink">E-Mail</label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  disabled={anyLoading}
                  className="w-full rounded-xl border border-hairline-strong bg-canvas px-4 py-3 text-[15px] text-ink transition-colors placeholder:text-muted-soft focus:border-ink focus:outline-none focus:ring-0 disabled:opacity-50"
                  placeholder="name@bistum.de"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-[13px] font-medium text-ink">Passwort</label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  disabled={anyLoading}
                  className="w-full rounded-xl border border-hairline-strong bg-canvas px-4 py-3 text-[15px] text-ink transition-colors placeholder:text-muted-soft focus:border-ink focus:outline-none focus:ring-0 disabled:opacity-50"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-[13px] text-[#dc2626]">
                  {error}
                </p>
              )}

              <button type="submit" disabled={anyLoading} className="pub-pill mt-2 w-full">
                {loading ? 'Anmelden…' : 'Anmelden'}
              </button>
            </form>
          </div>

          <p className="mt-6 text-center text-[13px] text-muted">
            <Link to="/" className="underline underline-offset-4 hover:text-ink">← Zur Startseite</Link>
          </p>
        </div>
      </main>
    </div>
  )
}
