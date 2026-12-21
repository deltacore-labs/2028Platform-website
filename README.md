# Rom 2028 — Website

Marketing-Landingpage und Admin-Portal für die **Rom 2028**-Pilgerreise-App.

## Überblick

Das Repository enthält zwei Bereiche:

- **Landingpage** (`/`) — öffentliche Marketing-Seite mit App-Download-Links (App Store & Google Play)
- **Admin-Portal** (`/admin/*`) — rollengeschützter Bereich für das Organisationsteam

## Technologie-Stack

| Bereich | Technologie |
|---|---|
| Framework | React 18 + TypeScript |
| Build | Vite |
| Styling | Tailwind CSS |
| Routing | React Router v6 |
| Datenabruf | TanStack Query |
| Tests | Vitest + Testing Library (jsdom) |
| Lint | ESLint 9 + typescript-eslint |
| Auth | Firebase |
| HTTP | Axios |
| Karten | Leaflet |
| Deployment | Cloudflare Workers (Wrangler) |
| CI/CD | GitHub Actions |

## Lokale Entwicklung

```bash
# Abhängigkeiten installieren
npm install

# Umgebungsvariablen anlegen
cp .env.example .env.local
# Werte in .env.local eintragen (siehe Abschnitt "Umgebungsvariablen")

# Entwicklungsserver starten
npm run dev
```

## Umgebungsvariablen

| Variable | Beschreibung |
|---|---|
| `VITE_API_URL` | URL des Backend-Workers `rom2028-worker` (Repo `deltacore-labs/Rom-2028-POC`) |
| `VITE_FIREBASE_API_KEY` | Firebase Web App Config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Web App Config |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Web App Config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Web App Config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web App Config |
| `VITE_FIREBASE_APP_ID` | Firebase Web App Config |
| `VITE_LINK_BASE_URL` | Optional. Basis der Eltern- und Beitrittslinks `<Basis>/e/<Code>` bzw. `<Basis>/g/<Code>`, ohne abschließenden `/`. Default `https://rom2028-app.deltacorelabs.de` |

Firebase-Werte sind unter **Firebase Console → Projekteinstellungen → Deine Apps** zu finden.

## Verfügbare Scripts

```bash
npm run dev         # Entwicklungsserver
npm run build       # Produktions-Build (TypeScript-Check + Vite)
npm run preview     # Produktions-Build lokal vorschauen
npm run lint        # ESLint
npm run typecheck   # TypeScript ohne Build prüfen
npm test            # Vitest (einmalig)
npm run test:watch  # Vitest im Watch-Modus
```

## Tests

Die Tests laufen komplett offline: Firebase, Axios-Adapter und Passkey-Aufrufe
werden gemockt, es gibt keinen Netzwerk- oder Firebase-Zugriff. Abgedeckt sind
API-Client (Auth-Header, Fehlerbehandlung), Rollen-Gating (`ProtectedRoute` und
die Routen in `App.tsx`), Auth-Kontext, Login/Logout, Navigation je Rolle sowie
Datums- und Sortierlogik. Die Zeitzone ist in `src/test/setup.ts` auf
`Europe/Berlin` fixiert.

## CI/CD

`.github/workflows/ci.yml` hat drei Jobs:

| Job | Wann | Was |
|---|---|---|
| `check` | jeder Push und PR | `npm ci`, lint, typecheck, test, build mit **Platzhalter-Werten** (keine Secrets nötig, daher laufen auch Fork-PRs und Dependabot) und Prüfung der Pflichtdateien in `dist/` |
| `deploy` | nur Push auf `main`, nur nach grünem `check` | Prüft, dass alle Secrets gesetzt sind, baut **neu** mit den echten `VITE_*`-Secrets und führt `wrangler deploy` aus |
| `smoke` | nach `deploy` | `scripts/smoke-test.sh` gegen die Live-Domain |

Der Deploy baut bewusst neu: Die `VITE_*`-Werte werden zur Build-Zeit ins Bundle
geschrieben, das Ergebnis aus `check` enthält nur Platzhalter und wird nie deployt.

Benötigte GitHub-Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` sowie
die sieben Pflicht-`VITE_*`-Variablen aus der Tabelle oben (`VITE_LINK_BASE_URL` ist optional).

### Smoke-Test

`scripts/smoke-test.sh <base-url>` erwartet HTTP 200 auf `/`, auf der Deep-Link-Route
`/admin/overview` (SPA-Fallback), auf `/.well-known/apple-app-site-association` und
auf `/.well-known/assetlinks.json` (jeweils `Content-Type: application/json`).
Manuell:

```bash
bash scripts/smoke-test.sh https://rom2028.deltacorelabs.de
```

### App Links

`public/.well-known/apple-app-site-association` (iOS) und `assetlinks.json` (Android)
werden per `public/_headers` mit `Content-Type: application/json` ausgeliefert.
In `assetlinks.json` muss der SHA-256-Fingerprint des Release-Zertifikats stehen,
solange dort `REPLACE_WITH_SHA256_CERT_FINGERPRINT` steht, funktionieren Android
App Links nicht (der Smoke-Test gibt dazu eine Warnung aus).

## Deployment

Jeder Push auf `main` wird nach grünem Check automatisch via GitHub Actions auf den
Cloudflare Worker `2028platform-website` (statische Assets, Domain
`rom2028.deltacorelabs.de`) deployed. Es darf nur dieser eine Deploy-Weg aktiv sein:
In den Worker-Einstellungen (Cloudflare Dashboard → Workers & Pages → Settings → Builds)
sollte keine Git-Anbindung (Workers Builds) verbunden sein.

Manuelles Deployment (nur mit bewusster Entscheidung):

```bash
npm run build
npx wrangler deploy --dry-run   # Konfiguration prüfen
npx wrangler deploy
```

Die Wrangler-Konfiguration liegt in [wrangler.toml](wrangler.toml). Das SPA-Routing wird über
`not_found_handling = "single-page-application"` abgebildet; es gibt keinen eigenen Worker-Code.

## Admin-Rollen

Das Portal kennt fünf Rollen mit unterschiedlichen Zugriffsrechten:

| Rolle | Zugang |
|---|---|
| `admin` | Vollzugriff inkl. Aktivitätsprotokoll |
| `miniteam` | Benutzer-, Gruppen-, Kontakt- und Matrix-Raum-Verwaltung |
| `leader` | Ankündigungen, Events, Übersicht |
| `malteser` | Notfallbereich |
| `participant` | Kein Admin-Zugang |

## Projektstruktur

```
src/
├── api/          # API-Aufrufe (Axios)
├── assets/       # Bilder, Fonts, Landing-CSS
├── components/   # Wiederverwendbare UI-Komponenten
├── context/      # React Context (Auth)
├── lib/          # API-Client, Firebase, QueryClient, Datums-Helfer
├── pages/        # Seitenkomponenten
├── test/         # Test-Setup und Fixtures
└── types.ts      # Gemeinsame TypeScript-Typen

scripts/
└── smoke-test.sh # Post-Deploy-Smoke-Test
```
