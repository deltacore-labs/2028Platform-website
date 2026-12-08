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
| `VITE_API_URL` | URL des Backend Cloudflare Workers (aus `2028Platform/worker`) |
| `VITE_FIREBASE_API_KEY` | Firebase Web App Config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Web App Config |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Web App Config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Web App Config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase Web App Config |
| `VITE_FIREBASE_APP_ID` | Firebase Web App Config |

Firebase-Werte sind unter **Firebase Console → Projekteinstellungen → Deine Apps** zu finden.

## Verfügbare Scripts

```bash
npm run dev        # Entwicklungsserver
npm run build      # Produktions-Build (TypeScript-Check + Vite)
npm run preview    # Produktions-Build lokal vorschauen
npm run typecheck  # TypeScript ohne Build prüfen
```

## Deployment

Jeder Push auf `main` wird automatisch via GitHub Actions gebaut und auf **Cloudflare Workers** deployed. Der Build-Artefakt aus dem `build`-Job wird direkt mit `wrangler deploy` veröffentlicht.

Für ein manuelles Deployment:

```bash
npm run build
npx wrangler deploy
```

Die Wrangler-Konfiguration liegt in [wrangler.toml](wrangler.toml). Das SPA-Routing wird über `not_found_handling = "single-page-application"` abgebildet.

## Admin-Rollen

Das Portal kennt fünf Rollen mit unterschiedlichen Zugriffsrechten:

| Rolle | Zugang |
|---|---|
| `admin` | Vollzugriff inkl. Aktivitätsprotokoll |
| `miniteam` | Benutzer- und Gruppen-Verwaltung |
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
├── lib/          # QueryClient, Hilfsfunktionen
├── pages/        # Seitenkomponenten
└── types.ts      # Gemeinsame TypeScript-Typen
```
