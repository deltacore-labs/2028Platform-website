# Design: Elternlink und Teilen-Texte für Gruppencodes

Freigegeben am 2026-12-21 (kurzes Design).

## Absicht
Die Gruppenleitung soll Eltern auf der Website einen fertigen Elternlink geben können, wie es die App
schon tut (`ParentCodeCard.tsx`). Der Beitrittscode für Teilnehmende bekommt einen ebenso fertigen
Teilen-Text.

## Ziele
- `VITE_LINK_BASE_URL` (optional, Default `https://rom2028-app.deltacorelabs.de`, ohne abschließenden `/`).
- `parentLink(code)` in `src/lib/parentCode.ts`: nur gültige 6-stellige Codes ergeben einen Link.
- Teilen-Text Eltern: Gruppenname, Code `123-456`, Link, Hinweis aufs Code-Feld der App.
  Der veraltete Hinweis „Ich bin Elternteil“ entfällt.
- Elterncode-Karte: „Link und Code kopieren“ statt „Kopieren“, dazu „Teilen“, wenn `navigator.share` existiert.
- Beitrittscode-Karte: „Kopieren“ kopiert einen Text mit Gruppenname und Code statt nur der Ziffern, dazu „Teilen“.

## Nicht-Ziele
- **Gruppen-Link für Teilnehmende.** Den gibt es im Worker nicht. Nötig wären im App-Repo:
  eine Route (z. B. `/g/:code`) mit eigener Seite (heute ist `kind=parent` in `renderJoinPage` fest
  verdrahtet), `/g/*` in der apple-app-site-association, eine App-Route plus Weiterleitung für Teilnehmende
  (`JoinLinkRedirect` behandelt nur Eltern).
- QR-Umstellung (siehe unten).

## Entscheidung QR-Code
Der Eltern-QR bleibt `rom2028://join?code=<code>&kind=parent`. Der Scanner der App
(`src/utils/inviteCode.ts`, `extractInviteCode`) nimmt ohne `code=` alle Ziffern der Eingabe:
Aus `https://rom2028-app.deltacorelabs.de/e/123456` würde „202812“, und ohne `kind=parent` gilt der
Scan als Beitrittscode. Ein https-QR wäre besser (Kamera ohne App führt in den Store), setzt aber
zuerst eine App-Änderung voraus: `/e/<code>` im Scanner als Elterncode erkennen.

## Annahmen
- Wer den Link öffnet, sieht nur den Code und Store-Buttons. Die Seite prüft nur das Format und schlägt nichts nach.
- Der Link ist wie der Code ein Zugangsdatum: nicht loggen, nicht in eigene URLs schreiben, nicht an Analytics senden.
- Android-App-Links hängen an `ANDROID_CERT_SHA256` im Worker. Der Wert ist in `worker/wrangler.toml` gesetzt.
  Ob er zum ausgelieferten Signaturzertifikat passt (bei Play App Signing der Schlüssel von Google), ist nicht geprüft.

## Ansätze
- A (gewählt): ein kombinierter Button „Link und Code kopieren“. Eltern brauchen beides, denn ohne App hilft nur der Code.
- B: getrennte Buttons „Code kopieren“ und „Link kopieren“. Mehr Knöpfe, und Eltern bekommen leicht nur eins von beiden.
- `navigator.share` als zusätzlicher Button, nur wenn vorhanden. Abbrechen des Teilen-Dialogs ist kein Fehler.
