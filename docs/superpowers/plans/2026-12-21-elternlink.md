# Elternlink Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Elternlink und fertige Teilen-Texte für Eltern- und Beitrittscode auf der Website.
**Architecture:** Reine Funktionen in `src/lib`, ein kleiner Teilen-Helfer, Anpassung der beiden Code-Karten.
**Tech Stack:** React 18, Vite (`import.meta.env`), Vitest + Testing Library.
**Spec:** `docs/superpowers/specs/2026-12-21-elternlink-design.md`

## Global Constraints
- Default-Basis `https://rom2028-app.deltacorelabs.de`; abschließende `/` werden entfernt.
- Codes und Links nie loggen und nicht an Analytics senden.
- Rückmeldung wie bisher: „✓ Kopiert“ bzw. „Kopieren nicht möglich“, nach 2,5 s zurück.

## Review Focus
- Basis-URL mit abschließendem `/` → kein doppelter Schrägstrich.
- Ungültiger Code → `parentLink` liefert `null`, es wird kein kaputter Link geteilt.
- Teilen-Dialog abgebrochen (`AbortError`) → keine Fehlermeldung.
- `navigator.share` fehlt → kein „Teilen“-Button.
- `navigator.share` wirft einen anderen Fehler → Fallback auf Kopieren.

### Task 1: Link-Basis, `parentLink`, Teilen-Texte
- Create/Modify: `src/lib/parentCode.ts`, `src/lib/parentCode.test.ts`, `src/lib/inviteCode.ts`, `src/lib/inviteCode.test.ts`, `.env.example`, `README.md`
- Produces: `linkBaseUrl(raw?: string): string`, `LINK_BASE_URL`, `parentLink(code: string, base = LINK_BASE_URL): string | null`,
  `parentCodeShareText(groupName, code, base = LINK_BASE_URL): string`, `inviteCodeShareText(groupName, code): string`
- [ ] Tests: Default, Trailing-Slash, `parentLink('123456')`, `parentLink('12345')` → null, neuer Teilen-Text ohne „Ich bin Elternteil“, Beitrittstext.
- [ ] FAIL → implementieren → PASS → Commit.

### Task 2: Teilen-Helfer und Karten
- Create: `src/lib/share.ts` (+ Test): `canShare(): boolean`, `shareText(text: string): Promise<'shared' | 'cancelled' | 'failed'>`
- Modify: `GroupParentCode.tsx` und `GroupInviteCode.tsx` (+ Tests)
- [ ] Tests: Button-Namen, kopierter Text, „Teilen“ nur mit `navigator.share`, Abbruch ohne Fehler, Fehler fällt aufs Kopieren zurück.
- [ ] FAIL → implementieren → PASS → Commit.

### Task 3: Gesamtprüfung
- [ ] `npm run lint`, `npm run typecheck`, `npm test`; echte Ausgaben melden.
