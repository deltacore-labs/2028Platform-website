# Status-Moderation, Unterkunft, Matrix-Rollen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Status-Posts moderieren, Unterkunft pro Gruppe bearbeiten und Matrix „Rollen durchsetzen“ auf der Admin-Website anbieten.

**Architecture:** Zwei neue Komponenten im aufgeklappten Gruppenpanel der GroupsPage (Muster `GroupParentCode`), ein Dialog auf MatrixRoomsPage. API-Funktionen in eigenen Modulen, Tests mocken `../lib/api` bzw. das API-Modul wie bei den Nachbarn.

**Tech Stack:** React 18, TanStack Query v5, Axios (`apiClient`), Tailwind v3, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-21-status-unterkunft-matrix-design.md`

## Global Constraints

- Rechte-Gate in der GroupsPage: `canManageInviteCode` (miniteam, admin, leader); 403 des Servers → „Dafür fehlt die Berechtigung.“
- Status-Bild nur per `apiClient` als Blob (`responseType: 'blob'`), nie `<img src=url>`; `URL.revokeObjectURL` beim Aufräumen.
- Unterkunft: alle Felder optional; name ≤ 120, address ≤ 300, phone ≤ 40 und nur `[+0-9 ()/-]`, lat ∈ [-90, 90], lng ∈ [-180, 180], Koordinaten nur gemeinsam; trimmen, leer → null.
- enforce-roles: nur `admin`; Antwort `{ locked: number, failed: string[] }`; 503 = Matrix nicht konfiguriert.
- Barrierefreiheit: Labels an allen Feldern, Fehler mit `role="alert"`, Dialog mit `role="dialog"`, `aria-modal`, Fokus-Falle, Escape; Kontrast ≥ 4,5:1 (nur vorhandene Tokens).
- Kein Posten von Status-Meldungen.
- Befehle: `npx vitest run <datei>`, `npm run lint`, `npm run typecheck`, `npm test`.

## Review Focus

- Post ohne Foto, und Foto-Abruf schlägt fehl → Post bleibt sichtbar, Platzhaltertext statt kaputtem Bild.
- Löschen scheitert (403/404) → Fehlermeldung, Post bleibt in der Liste.
- Koordinaten mit deutschem Komma („41,9028“) → wird als 41.9028 gesendet.
- Nur-Leerzeichen-Felder → werden als null gespeichert, keine Fehlermeldung.
- Server liefert `failed` mit Einträgen oder 503 → beides sichtbar, nicht als Erfolg dargestellt.

## File Structure

- Create `src/api/status.ts`, `src/api/status.test.ts`
- Create `src/components/GroupStatusPosts.tsx`, `.test.tsx`
- Create `src/lib/accommodation.ts`, `.test.ts` (Validierung, spiegelt `parseAccommodation`)
- Create `src/api/accommodation.ts`, `.test.ts`
- Create `src/components/GroupAccommodation.tsx`, `.test.tsx`
- Modify `src/pages/GroupsPage.tsx` (zwei Komponenten einhängen)
- Modify `src/api/matrixRooms.ts` (+ `matrixRooms.test.ts`), `src/pages/MatrixRoomsPage.tsx` (+ Test)
- Create `src/components/EnforceMatrixRolesDialog.tsx`, `.test.tsx`

---

### Task 1: Status-Posts moderieren

**Files:** siehe File Structure; Modify `src/pages/GroupsPage.tsx`

**Interfaces:**
- Produces: `type StatusPost = { id: string; text: string; createdAt: number; imageId?: string }`
- Produces: `fetchGroupStatusPosts(groupId: string): Promise<StatusPost[]>` (GET `/v1/groups/${id}/status`, liest `data.posts`)
- Produces: `deleteGroupStatusPost(groupId: string, postId: string): Promise<void>` (DELETE `/v1/groups/${id}/status/${postId}`)
- Produces: `fetchStatusImage(groupId: string, imageId: string): Promise<Blob>` (GET `.../status-images/${imageId}` mit `{ responseType: 'blob' }`)
- Produces: `GroupStatusPosts({ groupId, groupName })`, `statusPostsQueryKey(groupId)`

- [ ] **Step 1: API-Tests** in `src/api/status.test.ts` (Muster `groups.test.ts`, `get`/`delete` gemockt): Pfade wie oben; `fetchGroupStatusPosts` gibt `data.posts` zurück; `fetchStatusImage` ruft `get` mit `{ responseType: 'blob' }` auf und gibt den Blob zurück.
- [ ] **Step 2:** `npx vitest run src/api/status.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3:** `src/api/status.ts` implementieren.
- [ ] **Step 4:** Test läuft → PASS.
- [ ] **Step 5: Komponenten-Tests** `GroupStatusPosts.test.tsx` (gemockte `../api/status`, `URL.createObjectURL/revokeObjectURL` per `vi.stubGlobal`):
  - zeigt Text und Uhrzeit (`toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit', timeZone:'Europe/Rome'})`) der Posts, Leerzustand „Heute keine Meldungen.“
  - Post mit `imageId` → `findByRole('img', { name: 'Foto zur Meldung' })` mit `src` der Object-URL; Post ohne `imageId` → kein Bild; schlägt `fetchStatusImage` fehl → Text „Foto nicht verfügbar“.
  - „Löschen“ → Bestätigung („Meldung wirklich löschen?“ + „Endgültig löschen“/„Abbrechen“) → `deleteGroupStatusPost('g1','p1')` aufgerufen, Liste neu geladen.
  - Löschen scheitert mit `ApiError('Forbidden', 403)` → `role="alert"` „Dafür fehlt die Berechtigung.“, Post bleibt.
  - Unmount → `revokeObjectURL` aufgerufen.
- [ ] **Step 6:** Test läuft → FAIL.
- [ ] **Step 7:** `GroupStatusPosts` implementieren (Abschnittsüberschrift „Heutige Meldungen“ im Stil von GroupParentCode, Query `retry: false`, Bild-Unterkomponente mit eigenem `useQuery` auf `fetchStatusImage` und `useEffect`-Cleanup für die URL, Löschbestätigung inline pro Post, Fehlerübersetzung wie `friendlyError` in `GroupParentCode`). In `GroupsPage` unter `<GroupParentCode …/>` einhängen, gleiches Gate `canManageInviteCode`.
- [ ] **Step 8:** `npx vitest run src/api/status.test.ts src/components/GroupStatusPosts.test.tsx` → PASS; `npm run typecheck`.
- [ ] **Step 9: Commit** `feat(groups): heutige Status-Posts moderieren`

---

### Task 2: Unterkunft bearbeiten

**Files:** siehe File Structure; Modify `src/pages/GroupsPage.tsx`

**Interfaces:**
- Produces: `ACCOMMODATION_LIMITS = { name: 120, address: 300, phone: 40 }`
- Produces: `type AccommodationForm = { name: string; address: string; phone: string; lat: string; lng: string }`
- Produces: `validateAccommodation(form: AccommodationForm): { ok: true; value: Accommodation } | { ok: false; errors: Partial<Record<keyof AccommodationForm, string>> }` mit `type Accommodation = { name: string|null; address: string|null; phone: string|null; lat: number|null; lng: number|null }`
- Produces: `fetchAccommodation(groupId): Promise<Accommodation>`, `saveAccommodation(groupId, value: Accommodation): Promise<Accommodation>` (GET/PUT `/v1/groups/${id}/accommodation`)
- Produces: `GroupAccommodation({ groupId, groupName })`

- [ ] **Step 1: Validierungstests** `src/lib/accommodation.test.ts`: alles leer → `ok` mit lauter `null`; Whitespace → `null`; Name 121 Zeichen → Fehler bei `name` („Höchstens 120 Zeichen“), 120 OK; Adresse 301 Fehler; Telefon 41 Zeichen Fehler, `"+39 06/123-45 (0)"` OK, `"abc"` → „Nur Ziffern und + ( ) / - erlaubt“; `lat "41,9028"`, `lng "12,4964"` → `41.9028`/`12.4964`; nur `lat` gesetzt → Fehler bei `lng` („Breiten- und Längengrad nur gemeinsam angeben“); `lat "91"`/`lng "181"` → Fehler; `lat "abc"` → Fehler.
- [ ] **Step 2:** `npx vitest run src/lib/accommodation.test.ts` → FAIL.
- [ ] **Step 3:** `src/lib/accommodation.ts` implementieren (Regeln aus Global Constraints; Komma → Punkt vor `Number`, `Number.isFinite`-Prüfung).
- [ ] **Step 4:** Test läuft → PASS.
- [ ] **Step 5: API-Tests** `src/api/accommodation.test.ts`: GET-Pfad gibt `data` zurück; PUT sendet das Objekt unverändert an den Pfad und gibt `data` zurück.
- [ ] **Step 6:** FAIL → `src/api/accommodation.ts` implementieren → PASS.
- [ ] **Step 7: Komponenten-Tests** `GroupAccommodation.test.tsx` (gemockte `../api/accommodation`):
  - befüllt die Felder (Labels „Name der Unterkunft“, „Adresse“, „Telefon“, „Breitengrad“, „Längengrad“) aus dem Server; `null` → leere Felder.
  - Eingabe 121 Zeichen im Namen → `role="alert"`-Text „Höchstens 120 Zeichen“, `saveAccommodation` wird nicht aufgerufen, Eingabefeld `aria-invalid`.
  - gültiges Formular mit Komma-Koordinaten → `saveAccommodation('g1', { …, lat: 41.9028, lng: 12.4964 })`; danach Hinweis „Gespeichert“ (`role="status"`).
  - Nur-Leerzeichen-Felder → Speichern sendet lauter `null`.
  - Serverfehler 403 → „Dafür fehlt die Berechtigung.“; 400 mit Servertext → Servertext angezeigt.
- [ ] **Step 8:** FAIL → `GroupAccommodation` implementieren (Formular mit `<label htmlFor>`, `maxLength` an den Feldern, Fehler per `aria-describedby`, Speichern-Button deaktiviert während Mutation; nach Erfolg `setQueryData`). In `GroupsPage` einhängen (Gate `canManageInviteCode`).
- [ ] **Step 9:** `npx vitest run src/lib/accommodation.test.ts src/api/accommodation.test.ts src/components/GroupAccommodation.test.tsx` → PASS; `npm run typecheck`.
- [ ] **Step 10: Commit** `feat(groups): Unterkunft pro Gruppe bearbeiten`

---

### Task 3: Matrix „Rollen durchsetzen“

**Files:** `src/api/matrixRooms.ts` (+ Test), `src/components/EnforceMatrixRolesDialog.tsx` (+ Test), `src/pages/MatrixRoomsPage.tsx` (+ Test erweitern)

**Interfaces:**
- Produces: `enforceMatrixRoles(): Promise<{ locked: number; failed: string[] }>` (POST `/v1/users/matrix/enforce-roles`)
- Produces: `EnforceMatrixRolesDialog({ isPending, result, error, onCancel, onConfirm, onClose })` mit `result: { locked: number; failed: string[] } | null`, `error: string | null`

- [ ] **Step 1: API-Test** in `matrixRooms.test.ts`: POST an den Pfad, gibt `{locked, failed}` zurück, fehlendes `failed` → `[]`.
- [ ] **Step 2:** FAIL → `enforceMatrixRoles` ergänzen → PASS.
- [ ] **Step 3: Dialog-Tests**:
  - Vor Ausführung: `role="dialog"` mit Titel „Matrix-Rollen durchsetzen“, Erklärtext enthält „Mini-Team“ und „gesperrt“ sowie „Nur Leiter und Admins behalten Zugang“; Fokus liegt initial auf „Abbrechen“; „Jetzt durchsetzen“ ruft `onConfirm`.
  - Escape ruft `onCancel`, außer `isPending`.
  - Tab vom letzten Button springt zum ersten (Fokus-Falle).
  - `result={locked:3, failed:[]}` → `role="status"` „3 Konten gesperrt.“, Button „Schließen“ ruft `onClose`.
  - `result={locked:1, failed:['u9']}` → zusätzlich `role="alert"` „1 Konto konnte nicht gesperrt werden“ mit UID `u9`.
  - `error` → `role="alert"` mit Text.
- [ ] **Step 4:** FAIL → Dialog implementieren (Muster `ResolveEmergencyDialog`: Overlay, `useId` für `aria-labelledby`, Escape-Listener, Fokus-Falle per `keydown` Tab, Fokus-Rückgabe an das auslösende Element beim Schließen).
- [ ] **Step 5: Seitentests** in `MatrixRoomsPage.test.tsx` (`useAuth` per `vi.mock('../context/AuthContext')` wie `UsersPage.test.tsx`; `enforceMatrixRoles` im bestehenden API-Mock ergänzen): als `admin` Button „Rollen durchsetzen“ sichtbar, als `miniteam` nicht; Klick → Dialog, Bestätigen → `enforceMatrixRoles` einmal aufgerufen, Ergebnis sichtbar; `ApiError(…, 503)` → „Matrix-Administration ist auf dem Server nicht konfiguriert.“ und nicht als Erfolg.
- [ ] **Step 6:** FAIL → `MatrixRoomsPage` anpassen (`useAuth`, `useMutation`, Button neben „+ Neuer Raum“ nur für admin, Dialog-State). Bestehende Tests der Seite müssen `useAuth` mitliefern.
- [ ] **Step 7:** `npx vitest run src/api/matrixRooms.test.ts src/components/EnforceMatrixRolesDialog.test.tsx src/pages/MatrixRoomsPage.test.tsx` → PASS.
- [ ] **Step 8: Commit** `feat(matrix): Rollen durchsetzen für Admins`

---

### Task 4: Gesamtprüfung

- [ ] `npm run lint`, `npm run typecheck`, `npm test` laufen lassen; echte Ausgaben melden, Fehler nicht beschönigen.
- [ ] Plan und Spec sind bereits committet bzw. mit Task 1 zu committen (`docs: Plan …`).
