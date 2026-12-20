# QR-Code für den Elterncode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Elterncode-Karte der Website zeigt einen QR-Code, den der Scan-Button der App für beide Codearten versteht.

**Architecture:** Der Eltern-QR enthält `rom2028://join?code=<6 Ziffern>&kind=parent`. Die Website erzeugt ihn mit dem vorhandenen `qrcode`-Paket. Die App parst beim Scan die Art des Codes und löst ihn mit `kind: 'parent'` ein; das Backend bleibt unverändert.

**Tech Stack:** Website: React, Vite, Vitest, `qrcode`. App: Expo, React Native, Jest, `expo-camera`.

**Spec:** `docs/superpowers/specs/2026-12-20-elterncode-qr-design.md` (Website-Repo)

## Global Constraints

- QR-Inhalt Eltern: `rom2028://join?code=123456&kind=parent` (Schema `rom2028` steht in `app.json`).
- QR-Inhalt Beitrittscode bleibt unverändert: nur die 6 Ziffern.
- Elterncode: genau 6 Ziffern, Anzeige `123-456`.
- QR-Bild: Fehlerkorrektur M, 4 Module Rand, schwarz auf weiß, 640 px erzeugt, 144 px (`w-36 h-36`) angezeigt.
- Codes werden nie geloggt.
- Kein Druckblatt, keine Backend-Änderung.

## Review Focus

- Bare 6 Ziffern gescannt im Eltern-Modus: wird als Elterncode eingelöst.
- Eltern-QR gescannt im Teilnehmer-Modus: App wechselt in den Eltern-Modus und löst mit `kind: 'parent'` ein, nie als Teilnehmer.
- `kind=Parent` in anderer Schreibweise und Reihenfolge der Parameter (`kind=parent&code=…`): wird erkannt.
- QR-Erzeugung schlägt fehl: der Code bleibt sichtbar, die Karte bricht nicht.
- Code wird erneuert: das QR-Bild passt zum neuen Code.

---

## Task 1: Website – QR auf der Elterncode-Karte

**Repo:** `/Users/I767513/Xcode/2028Platform-website`, Branch `feat/elterncode-qr` von `main`.

**Files:**
- Modify: `src/lib/parentCode.ts`, `src/lib/parentCode.test.ts`
- Create: `src/lib/useQrDataUrl.ts`
- Modify: `src/components/GroupInviteCode.tsx` (lokalen Hook entfernen, importieren)
- Modify: `src/components/GroupParentCode.tsx`, `src/components/GroupParentCode.test.tsx`

**Interfaces:**
- Produces: `parentCodeQrPayload(code: string): string` in `src/lib/parentCode.ts`.
- Produces: `useQrDataUrl(content: string | null | undefined): string | null` in `src/lib/useQrDataUrl.ts`. Verhalten wie der bisherige Hook in `GroupInviteCode.tsx`, nur dass der übergebene Inhalt direkt kodiert wird.

- [x] **Step 1: Branch anlegen.** `git switch -c feat/elterncode-qr origin/main`. Der 6-Ziffern-Fix ist auf `main` schon enthalten (PR #34), daher kein eigener Fix-Commit; nur die Dokumente in `docs/superpowers/` committen: `docs: Design und Plan für den Elterncode-QR`.
- [ ] **Step 2: Failing-Tests schreiben.** In `parentCode.test.ts`: `parentCodeQrPayload('123456')` ergibt `'rom2028://join?code=123456&kind=parent'`. In `GroupParentCode.test.tsx`: Test „zeigt vorhandenen Code“ erwartet jetzt ein `img` mit Namen `QR-Code für Eltern der Gruppe Gruppe Nord` (`findByRole('img', …)`, mit `vi.mock('qrcode')` und `toDataURL` → `'data:image/png;base64,AAA'`); neuer Test: `toDataURL` wurde mit `'rom2028://join?code=123456&kind=parent'` aufgerufen; neuer Test: lehnt `toDataURL` ab, bleibt `123-456` sichtbar und es gibt kein `img`; nach „Code erneuern“ wird `toDataURL` mit dem neuen Code aufgerufen (`876543`).
- [ ] **Step 3: Tests ausführen, Fehlschlag prüfen.** `npx vitest run src/lib/parentCode.test.ts src/components/GroupParentCode.test.tsx`. Erwartet: FAIL (`parentCodeQrPayload` fehlt, kein QR-Bild).
- [ ] **Step 4: Implementieren.** `parentCodeQrPayload` in `parentCode.ts`. `useQrDataUrl.ts` aus `GroupInviteCode.tsx` herausziehen (Dokumentationskommentar mitnehmen) und dort importieren. In `GroupParentCode.tsx`: `useQrDataUrl(code ? parentCodeQrPayload(code) : null)`; Layout wie `GroupInviteCode` (`flex flex-wrap items-center gap-6`, links `<img … className="w-36 h-36 rounded-lg border border-hairline bg-white">` oder ein leerer weißer Platzhalter, rechts die bisherige Spalte). Beschreibungstext ergänzen: Eltern geben den Code in der App ein oder scannen den QR-Code.
- [ ] **Step 5: Gesamte Suite und Typecheck.** `npx vitest run` und `npx tsc --noEmit -p .`. Erwartet: alles grün. Bestehender Test „ohne QR-Code“ ist in Step 2 schon angepasst.
- [ ] **Step 6: Commit** `feat(groups): QR-Code für den Elterncode`.

## Task 2: App – Scanner versteht den Eltern-QR

**Repo:** `/Users/I767513/Xcode/Rom-2028-POC-parent6` (sauberer Checkout), Branch `feat/elterncode-qr` von `origin/main`.

**Files:**
- Modify: `src/utils/inviteCode.ts`, `src/utils/__tests__/inviteCode.test.ts`
- Modify: `app/onboarding.tsx`, `app/__tests__/onboarding.test.tsx`

**Interfaces:**
- Produces: `parseScannedCode(scanned: string): { code: string; kind: 'participant' | 'parent' }` in `src/utils/inviteCode.ts`. `code` wie `extractInviteCode`; `kind` ist `'parent'` genau dann, wenn der Inhalt einen Query-Parameter `kind=parent` enthält (ohne Beachtung der Groß-/Kleinschreibung, an beliebiger Stelle).
- Produces: in `onboarding.tsx` nimmt `submit(raw: string, asParent: boolean = parentMode)` die Art explizit.

- [ ] **Step 1: Failing-Tests für `parseScannedCode`.** `'rom2028://join?code=123456&kind=parent'` → `{ code: '123456', kind: 'parent' }`; `'rom2028://join?kind=parent&code=123456'` → gleich; `'rom2028://join?code=123456&kind=Parent'` → `'parent'`; `'rom2028://join?code=123456'` → `'participant'`; `'123456'` → `{ code: '123456', kind: 'participant' }`; `'123-456'` → Code `'123456'`.
- [ ] **Step 2: Failing-Tests für das Onboarding.** Im Describe „Elternteil (Elterncode)“: (a) Der Test „schaltet auf den Elterncode um, ohne Scan“ erwartet jetzt `getByTestId('code-scan')` auch im Eltern-Modus. (b) Neu: Im Teilnehmer-Modus löst ein Scan von `rom2028://join?code=123456&kind=parent` (über `onBarcodeScanned` der gemockten `camera-view`) `mockJoinGroupByCode('123456', 'parent')` aus und zeigt „Dein Elterncode“. (c) Neu: Im Eltern-Modus löst ein Scan von `123456` ebenfalls `('123456', 'parent')` aus. (d) Neu: Ein Scan von `rom2028://join?code=123456` im Teilnehmer-Modus löst weiter `('123456', 'participant')` aus (bestehender Aufruf-Stil des Mocks prüfen und übernehmen).
- [ ] **Step 3: Fehlschlag prüfen.** `npx jest src/utils/__tests__/inviteCode.test.ts app/__tests__/onboarding.test.tsx`. Erwartet: FAIL (`parseScannedCode` fehlt, Scan-Button im Eltern-Modus nicht da).
- [ ] **Step 4: Implementieren.** `parseScannedCode` in `src/utils/inviteCode.ts`. In `onboarding.tsx`: `submit` bekommt den Parameter und reicht ihn an `onSubmit(value, asParent)`; der Scan-Handler ruft `parseScannedCode(data)`, bei `kind === 'parent'` zuerst `setParentMode(true)`, dann `setCode(code)` und `submit(code, true)`, sonst `submit(code, parentMode)` (bei Eltern-Modus mit nackten Ziffern bleibt es also ein Elterncode). Scan-Button nur noch bei `alreadyJoined` ausblenden. Untertitel im Eltern-Modus: „Gib den 6-stelligen Code ein, den du von der Gruppenleitung bekommen hast, oder scanne den QR-Code.“ (den bestehenden Test auf diesen Text anpassen). Kommentar „no QR scan“ in der Datei anpassen.
- [ ] **Step 5: Gesamte Suite.** `npx jest` und `npx tsc --noEmit`. Erwartet: grün.
- [ ] **Step 6: Commit** `feat(eltern): Eltern-QR im Onboarding scannen`.

## Task 3: Pull Requests

- [ ] **Step 1:** Beide Branches pushen und je einen PR gegen `main` öffnen (Website: `deltacore-labs/2028Platform-website`, App: `deltacore-labs/Rom-2028-POC`). Beschreibung auf Deutsch; im PR der Website auf den App-PR und die Ausroll-Reihenfolge (erst App, dann Website) hinweisen und umgekehrt.
- [ ] **Step 2:** PR-Links melden.

## Selbstprüfung
Spec-Abdeckung: Format, Website-Karte, gemeinsamer Hook, App-Parser, Scan-Button, Alt-Text, Tests und Ausrollen sind je einem Schritt zugeordnet; Druckblatt und Backend sind bewusst ausgenommen.
