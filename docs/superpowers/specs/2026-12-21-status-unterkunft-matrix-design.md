# Design: Status-Moderation, Unterkunft, Matrix „Rollen durchsetzen“

Freigegeben am 2026-12-21 (kurzes Design, kleine Änderung).

## Absicht
Drei Lücken der Admin-Website schließen, für die der Worker die Endpunkte schon hat. Mini-Team und Admin sollen ohne App eingreifen können.

## Ziele
1. Heutige Status-Posts einer Gruppe samt Foto sehen und einzelne Posts löschen.
2. Unterkunft einer Gruppe anzeigen und bearbeiten (speist die Offline-Notfallkarte der App).
3. Admin kann Matrix „Rollen durchsetzen“ mit Bestätigung und Ergebnisanzeige auslösen.

## Nicht-Ziele
- Posten von Status-Meldungen (löst Push an Eltern aus).
- Eltern-Verknüpfungen auflisten/entfernen (Worker erlaubt es nur dem Elternteil selbst; braucht erst Backend).
- Partnerbistümer, WCAG-Audit.

## Randbedingungen aus dem Worker
- Rechte (`loadManageableGroup`): admin, miniteam (eigenes Bistum), leader (eigene Gruppe). Website-Gate wie GroupInviteCode/GroupParentCode; Server-403 wird als „Dafür fehlt die Berechtigung“ angezeigt.
- Status: GET liefert nur Posts seit Rom-Mitternacht. Bild-Abruf braucht Auth-Header, daher Blob über `apiClient` und `URL.createObjectURL` (beim Aufräumen `revokeObjectURL`).
- Unterkunft (`parseAccommodation`): alle Felder optional, keine Pflichtfelder. name ≤120, address ≤300, phone ≤40 und nur `[+0-9 ()/-]`, lat ±90, lng ±180, Koordinaten nur gemeinsam. Leer wird null. Eingaben werden getrimmt.
- enforce-roles: nur admin; 503 wenn Matrix nicht konfiguriert; Antwort `{ locked: number, failed: string[] }`; wiederholbar.

## Ansätze
- A (gewählt): neue Komponenten im aufgeklappten Gruppenpanel der GroupsPage (Muster GroupParentCode), Matrix-Button + Dialog auf MatrixRoomsPage.
- B: eigene Detailseite pro Gruppe. Mehr Routing/Nav ohne Nutzen.
- C: Modale pro Funktion. Mehr Fokus-Verwaltung, schlechter lesbar.

## Design
- `src/api/status.ts`, `src/api/accommodation.ts`, `enforceMatrixRoles` in `src/api/matrixRooms.ts`.
- `GroupStatusPosts`, `GroupAccommodation` in `src/components/`, je mit Test.
- Matrix: Admin-only-Button, Dialog (role="dialog", aria-modal, Fokus-Falle, Escape), Ergebnisbereich mit `role="status"`.
- Barrierefreiheit: Labels an allen Feldern, Fehler per `role="alert"`, Kontrast ≥ 4,5:1 (vorhandene Tokens).

## Dem Bauenden überlassen
Konkrete Texte und Tailwind-Klassen nach DESIGN.md und den Nachbarkomponenten.
