# Gruppen-Tags – Kurzdesign

Datum: 2026-12-08 · Umfang: kleine bis mittlere Änderung, Backend (`2028Platform/worker`) und Webseite (dieses Repo)

## Absicht
Personen sollen über Tags sortiert, gefunden und gezielt angeschrieben werden („Bus 16", „Pfarrei Heilig Geist", …). Jede Gruppe bekommt dafür automatisch einen eigenen Tag. Wer einer Gruppe beitritt, hat den Tag sofort und sieht ihn ohne Handarbeit eines Admins.

## Ziele
- Jede Gruppe hat genau einen Gruppen-Tag mit dem Gruppennamen.
- Beitritt (per Code oder per freigegebener Anfrage) setzt den Tag sofort.
- Gruppen-Tags erscheinen überall wie normale Tags (Nutzerliste, Ankündigungs-Zielgruppe).
- Nutzerliste lässt sich nach Tags suchen/filtern.
- Bestehende Gruppen und Mitglieder bekommen ihre Tags per Migration nachträglich.

## Nicht-Ziele
- Handgepflegte Tags (z. B. „Bus 16") bleiben unverändert und frei vergebbar.
- Keine Änderung am Format der Beitrittscodes.

## Anti-Ziele
- Kein Sonderfall für Gruppen-Tags in Ankündigungen oder Versand.
- Gruppen-Tag und tatsächliche Gruppenmitgliedschaft dürfen nicht auseinanderlaufen.

## Approaches
- **A. Echte Tags, vom Backend gepflegt** (gewählt): `tags.group_id`; Backend legt Tag an, setzt ihn beim Beitritt, benennt ihn mit um, löscht ihn mit. Gruppen-Tags verhalten sich überall wie normale Tags.
- B. Virtuelle Tags aus der Gruppenzugehörigkeit: nichts kann auseinanderlaufen, aber jede Stelle braucht eine Sonderbehandlung.
- C. Nur Webseite: nicht machbar, der Code-Beitritt läuft im Backend.

## Design
Backend:
- Migration `0030`: `tags.group_id` (nullable, unique) + Nachfüllen: ein Tag je bestehender Gruppe, `user_tags` für alle aktuellen Mitglieder.
- Gruppe anlegen → Tag anlegen (Name = Gruppenname, `diocese_id` der Gruppe). Gruppe umbenennen → Tag umbenennen. Gruppe löschen → Tag samt `user_tags` löschen.
- Jede Stelle, die `users.group_id` ändert, hält den Gruppen-Tag synchron: `join-by-code`, Freigabe von Beitrittsanfragen, `PUT /users/:uid` mit `group_id`, Entfernen aus der Gruppe. Wechsel = alten Gruppen-Tag weg, neuen setzen. Ein Hilfsfunktions-Aufruf statt verstreuter Einzel-Inserts.
- `PUT /users/:uid/tags` (Ersetzen) darf den Gruppen-Tag nicht entfernen und keine fremden Gruppen-Tags setzen; `DELETE /tags/:id` lehnt Gruppen-Tags ab (409).
- `GET /v1/tags` liefert `groupId` mit.

Webseite:
- `Tag` bekommt `groupId?: string | null`.
- Gruppen-Tags in der Tag-Bearbeitung als gesperrt markiert und nicht löschbar.
- Nutzerliste: Suche/Filter nach Tag. Die Tags je Person werden dort bereits angezeigt, also erscheint der Gruppen-Tag nach dem Beitritt automatisch.
- Ankündigungen: Mehrfachauswahl von Tags bedeutet **ODER** (wie heute). Das ist meine Annahme, vom Nutzer noch nicht bestätigt.

## Dem Bauenden überlassen
Dateiaufbau der Hilfsfunktion, genaue Gestaltung des Filters, Tests im bestehenden Stil (`tags.test.ts`, `groups.test.ts`).
