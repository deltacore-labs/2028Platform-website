# QR-Code für den Elterncode – Design

## Absicht
Eltern sollen den Elterncode wie den Beitrittscode per QR-Code scannen können, statt 6 Ziffern abzutippen. Die Gruppenleitung zeigt den QR-Code auf der Gruppenseite (Website) und die App liest ihn im Onboarding.

## Ziele
- Die Karte „Elterncode“ (Website) zeigt neben dem Code einen QR-Code, im selben Aufbau wie der Beitrittscode.
- Der Scan-Button der App funktioniert für beide Codearten, egal ob vorher „Ich bin Elternteil“ gewählt wurde.

## Nicht-Ziele
- Kein Druckblatt für den Elterncode (der Beitrittscode hat eines; bei Bedarf eigene Anfrage).
- Keine Backend-Änderung: `POST join-by-code` mit `kind: 'parent'` gibt es bereits.
- Der QR-Inhalt des Beitrittscodes bleibt unverändert (nur 6 Ziffern), damit bereits ausgegebene QR-Codes und alte App-Versionen weiter funktionieren.
- Keine Universal Links; es bleibt beim App-Schema `rom2028://`.

## Anti-Ziel
Ein Elterncode darf nie jemanden in eine Gruppe eintreten lassen, auch nicht über einen gescannten QR-Code.

## Ansätze
- **A) Nur Ziffern im QR.** App zeigt den Scan-Button auch im Eltern-Modus. Klein, aber der QR trägt nicht, welche Art Code er ist; Eltern müssen vorher den Modus wählen. Nicht gewählt.
- **B) QR mit Art (gewählt):** `rom2028://join?code=123456&kind=parent`. Die App erkennt „Eltern“ selbst. Mehr App-Änderung, dafür ein Scan-Button für alles.

## Entwurf (B)

**Format.** Eltern-QR = `rom2028://join?code=<6 Ziffern>&kind=parent`. Das Schema `rom2028` ist in `app.json` schon eingetragen, und `extractInviteCode` kennt `join?code=` bereits.

**Website** (`2028Platform-website`)
- `src/lib/parentCode.ts`: `parentCodeQrPayload(code)` baut die URL.
- `GroupParentCode.tsx`: QR-Bild links neben Code und Buttons, wie in `GroupInviteCode` (Fehlerkorrektur M, 4 Module Rand, schwarz auf weiß, auch im Dunkelmodus). Alt-Text „QR-Code für Eltern der Gruppe …“. Fällt das Erzeugen aus, bleibt der Code sichtbar.
- Der Hook `useQrDataUrl` liegt bisher in `GroupInviteCode.tsx`; er zieht in eine gemeinsame Datei, damit nichts doppelt ist.
- Der QR-Inhalt wird wie der Code nie geloggt oder in URLs der Website geschrieben.

**App** (`Rom-2028-POC`, `app/onboarding.tsx`, `src/utils/inviteCode.ts`)
- Neue Funktion `parseScannedCode(data)` liefert `{ code, kind }`. `kind` ist `'parent'`, wenn der Inhalt `kind=parent` trägt, sonst `'participant'`.
- `submit` bekommt die Art als Parameter statt sie aus dem State zu lesen. Beim Scan eines Eltern-QR wechselt die App in den Eltern-Modus und löst den Code als Elterncode ein.
- Der Scan-Button wird auch im Eltern-Modus gezeigt (weiter ausgeblendet, wenn die Gruppe schon gesetzt ist). Der Hinweistext im Eltern-Modus erwähnt das Scannen.
- Ein QR ohne `kind` (reine Ziffern) im Eltern-Modus wird als Elterncode versucht. Ein Einladungs-QR schlägt dann sicher mit „ungültig“ fehl.

**Alte App-Versionen.** Sie lesen `code=` und senden ihn ohne `kind`. Das Backend lehnt das ab (Anti-Ziel bleibt erfüllt), die Eltern sehen „Code nicht gültig“ und können den Code von Hand eingeben.

**Tests.** Website: Payload-Funktion, Karte zeigt QR-Bild mit dem richtigen Inhalt, Karte ohne Code zeigt keinen QR. App: `parseScannedCode` (nackte Ziffern, `join?code=`, `kind=parent`, Bindestriche), Scan-Button im Eltern-Modus sichtbar, Eltern-QR im Teilnehmer-Modus löst mit `asParent = true` ein.

## Ausrollen
Erst die App (neuer Scanner), dann die Website, damit niemand einen QR scannt, den die installierte App nicht versteht. Neue App-Versionen müssen aber erst in den Stores ankommen; bis dahin bleibt das Abtippen der Weg.

## Meine Entscheidungen (zum Prüfen)
- Das Parameter-Format `kind=parent` und die Beibehaltung des Beitrittscode-QR.
- Kein Druckblatt.
- Der Hook zieht in eine gemeinsame Datei.

## Dem Bauenden überlassen
Dateiname des gemeinsamen Hooks, genaue Wortwahl der Texte, Aufbau der Tests.
