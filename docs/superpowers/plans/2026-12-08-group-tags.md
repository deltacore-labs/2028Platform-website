# Gruppen-Tags Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jede Gruppe hat automatisch einen Tag; wer der Gruppe beitritt, bekommt ihn sofort und sieht ihn in der Nutzerliste; die Nutzerliste lässt sich nach Tags filtern.

**Architecture:** Echte Tag-Zeilen mit `tags.group_id` und festem Tag-Id-Schema `grp-<groupId>`. Eine zentrale Hilfsfunktion `syncUserGroupTag` im Backend wird an jeder Stelle aufgerufen, die `users.group_id` ändert. Die Webseite bekommt nur Anzeige, Sperre und Filter.

**Tech Stack:** Backend: Cloudflare Worker, Hono, drizzle-orm (D1/SQLite), vitest. Web: React, TanStack Query, vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-group-tags-design.md` (Web-Repo `2028Platform-website`)

**Zwei Repos:** Tasks 1–5 gehören ins Backend `/Users/I767513/Xcode/2028Platform/worker` (Repo `2028Platform`, auf `main` liegen uncommittete fremde Änderungen: dort in einem neuen Branch/Worktree arbeiten, nichts davon anfassen). Tasks 6–7 gehören ins Web-Repo `/Users/I767513/Xcode/2028Platform-website`.

## Global Constraints

- Tag-Id einer Gruppe: exakt `grp-` + Gruppen-Id. Tag-Name = Gruppenname, `diocese_id` = Bistum der Gruppe, `created_by` = `'system'`.
- Mehrfachauswahl von Tags beim Versenden bleibt **ODER** (`announcementVisibleByTag` ist schon so; nicht ändern).
- Handgepflegte Tags und das Format der Beitrittscodes bleiben unverändert.
- Gruppen-Tag und `users.group_id` dürfen nie auseinanderlaufen: jede Änderung von `group_id` ruft `syncUserGroupTag`.
- UI-Texte deutsch, Stil der bestehenden Seiten (Tailwind-Klassen wie in `UsersPage.tsx`).

## Review Focus

- Person wechselt die Gruppe → alter Gruppen-Tag weg, neuer da, handgepflegte Tags bleiben (Task 1).
- Gruppe wird gelöscht → Tag und alle Zuordnungen verschwinden, keine verwaisten `user_tags` (Task 3).
- `PUT /users/:uid/tags` (Ersetzen) darf den eigenen Gruppen-Tag nicht entfernen und keinen fremden Gruppen-Tag setzen (Task 4).
- Migration auf bestehender Datenbank: Personen ohne Gruppe bekommen keinen Tag, Gruppen ohne Bistum und mehrfach ausgeführte Migration brechen nicht (Task 2).
- Die Webseite sendet `tag_ids`, das Backend liest nur `tagIds`; `GET /v1/users` liefert gar keine Tags. Beides ist heute schon kaputt und wird in Task 4 beziehungsweise 5 behoben.

---

## Backend

### Task 1: Hilfsmodul `group-tags` und Test-Datenbank

**Files:**
- Create: `worker/src/group-tags.ts`, `worker/src/group-tags.test.ts`, `worker/src/test-db.ts`
- Modify: `worker/src/db/schema.ts` (Tabelle `tags`)

**Interfaces:**
- Produces (`group-tags.ts`):
  - `groupTagId(groupId: string): string` → `grp-${groupId}`
  - `isGroupTagId(tagId: string): boolean`
  - `createGroupTag(db: Db, group: { id: string; name: string; dioceseId: string | null }): Promise<void>` (idempotent, `onConflictDoNothing`)
  - `renameGroupTag(db: Db, group: { id: string; name: string; dioceseId: string | null }): Promise<void>`
  - `deleteGroupTag(db: Db, groupId: string): Promise<void>` (löscht `user_tags` des Tags und die Tag-Zeile)
  - `syncUserGroupTag(db: Db, uid: string, groupId: string | null): Promise<void>` (entfernt alle `grp-%`-Zuordnungen der Person, setzt bei `groupId !== null` genau den Tag dieser Gruppe)
  - `type Db = ReturnType<typeof drizzle>` (wie in den Routern)
- Produces (`test-db.ts`): `createTestDb(): Db`: In-Memory-Datenbank, auf die alle `src/db/migrations/*.sql` der Reihe nach angewendet sind.
- Schema: `tags.groupId: text('group_id')`, `uniqueIndex('idx_tags_group_id').on(t.groupId)`.

- [ ] **Step 1: `test-db.ts` bauen.** Mit `node:sqlite` (`DatabaseSync(':memory:')`) und `drizzle-orm/sqlite-proxy` (Callback führt `all`/`run`/`get`/`values` aus); Migrationen aus `src/db/migrations` sortiert lesen, an `--> statement-breakpoint` trennen und ausführen. Keine neue Abhängigkeit. Vorher prüfen, dass `node -e "require('node:sqlite')"` läuft (Node ≥ 22.5). Falls nicht: stattdessen `better-sqlite3` als devDependency und `drizzle-orm/better-sqlite3`.
- [ ] **Step 2: Failing tests schreiben** in `group-tags.test.ts` (Migration 0030 existiert noch nicht, daher wird der Lauf zunächst scheitern):
  - `groupTagId('g1') === 'grp-g1'`, `isGroupTagId('grp-g1') === true`, `isGroupTagId('3f2a…uuid') === false`
  - `syncUserGroupTag` setzt den Tag der Gruppe und lässt einen handgepflegten Tag (`bus16`) bestehen
  - Gruppenwechsel g1 → g2: `user_tags` der Person enthält `grp-g2` und `bus16`, nicht `grp-g1`
  - `syncUserGroupTag(db, uid, null)` entfernt `grp-g1`, `bus16` bleibt
  - zweimal gleicher Aufruf erzeugt keine Dopplung (kein Fehler, eine Zeile)
  - `renameGroupTag` ändert `tags.name`; `deleteGroupTag` entfernt Tag und alle `user_tags`-Zeilen dieses Tags, andere Tags unberührt
- [ ] **Step 3:** `tags.groupId` + Unique-Index in `schema.ts` ergänzen (Migration folgt in Task 2; für die Tests Task 2 Step 1 vorziehen, falls nötig).
- [ ] **Step 4:** `group-tags.ts` implementieren. `syncUserGroupTag`: erst `delete from user_tags where user_id = uid and tag_id like 'grp-%'`, dann bei Gruppe `insert … onConflictDoNothing`.
- [ ] **Step 5: Run:** `cd worker && npx vitest run src/group-tags.test.ts` → Expected: alle PASS.
- [ ] **Step 6: Commit** (`feat(worker): group tag helpers`).

### Task 2: Migration `0030_group_tags.sql`

**Files:**
- Create: `worker/src/db/migrations/0030_group_tags.sql`
- Test: `worker/src/db/migrations/group-tags-migration.test.ts`

**Interfaces:**
- Consumes: `createTestDb` (Task 1), aber mit Migration-Stand **0029** als Ausgangslage, dann 0030 anwenden. Falls `createTestDb` nur „alles" anwendet: einen optionalen Parameter `upTo?: string` (Dateiname-Präfix) ergänzen.

- [ ] **Step 1: Failing test:** Datenbank bis 0029, Testdaten: Gruppe `g1` („Bus 16", Bistum d1), Gruppe `g2` ohne Bistum, Person `u1` in g1, Person `u2` ohne Gruppe, handgepflegter Tag `t-manual` an `u1`. Nach Anwendung von 0030: Tags `grp-g1` und `grp-g2` mit `group_id` gesetzt und Namen = Gruppenname; `user_tags` enthält `(u1, grp-g1)` und `(u1, t-manual)`, nichts für `u2`; 0030 ein zweites Mal ausführen wirft nicht und dupliziert nichts.
- [ ] **Step 2: Run:** FAIL (Datei fehlt).
- [ ] **Step 3: Migration schreiben:** `ALTER TABLE tags ADD COLUMN group_id text;`, `CREATE UNIQUE INDEX idx_tags_group_id ON tags(group_id);`, dann `INSERT OR IGNORE INTO tags … SELECT 'grp-'||id, name, diocese_id, 'system', unixepoch(), id FROM groups;` und `INSERT OR IGNORE INTO user_tags SELECT uid, 'grp-'||group_id FROM users WHERE group_id IS NOT NULL;`. Die Spaltenreihenfolge von `tags` aus `0028_tags_system.sql` beachten. „Zweimal ausführen" gilt für die beiden INSERTs; `ALTER`/`CREATE INDEX` im Test nur einmal ausführen.
- [ ] **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** (`feat(worker): migrate group tags`).

### Task 3: Gruppen-Router ruft die Hilfsfunktionen auf

**Files:**
- Modify: `worker/src/routes/groups.ts` (Stellen: `join-by-code` ab Zeile ~105 beide Zweige, `POST /` ~252–256, `PUT /:id` ~293, `DELETE /:id` ~414, Freigabe ~573, Verlassen ~657)
- Test: `worker/src/routes/groups-tags.test.ts`

**Interfaces:**
- Consumes: `createGroupTag`, `renameGroupTag`, `deleteGroupTag`, `syncUserGroupTag`, `createTestDb`.

- [ ] **Step 1: Failing tests** mit `createTestDb` und dem `groupsRouter`, wie `groups.test.ts` ihn per `app.route` einhängt, plus Middleware, die `db`, `uid` und Bindings setzt. Testfälle (jeweils Antwort-Status und `tags`/`user_tags`-Inhalt prüfen):
  - `POST /` legt Tag `grp-<id>` an; ein Leader, der anlegt, bekommt ihn auch selbst
  - `POST /join-by-code` mit gültigem Code: neue Person und bestehende Person (aus anderer Gruppe) haben danach genau den Tag der neuen Gruppe
  - `PUT /:id/join-requests/:requestId` mit `approve`: Antragsteller hat den Tag; `reject` ändert nichts
  - Verlassen (`DELETE`-Route der Gruppenmitgliedschaft, Zeile ~645ff.): Tag weg
  - `PUT /:id` mit neuem Namen: Tag-Name folgt
  - `DELETE /:id`: Tag und alle `user_tags` dazu weg, andere Tags bleiben
- [ ] **Step 2: Run:** FAIL.
- [ ] **Step 3: Aufrufe einbauen:** direkt nach jedem erfolgreichen Schreiben von `users.group_id` (auch beim Neuanlegen der Person in `join-by-code`); `createGroupTag` direkt nach dem `groups`-Insert; `renameGroupTag` nach dem Umbenennen; `deleteGroupTag` **vor** dem `delete from groups`. Keine Logik verdoppeln, nur die Hilfsfunktionen aufrufen.
- [ ] **Step 4: Run:** `npx vitest run src/routes/groups-tags.test.ts src/routes/groups.test.ts` → PASS.
- [ ] **Step 5: Commit** (`feat(worker): keep group tags in sync in group routes`).

### Task 4: Users-Router: Gruppenänderungen und Tag-Endpunkte

**Files:**
- Modify: `worker/src/routes/users.ts` (Stellen: `PATCH`/Profil `group_id` ~608, Bistumswechsel ~633, Rollenwechsel ~966/969, `PUT /:uid/group` ~1000–1012 beide Zweige, `PUT /:uid/tags` ~1170–1197)
- Modify: `worker/src/routes/tags.ts` (`DELETE /:id`, `GET /`)
- Test: `worker/src/routes/users-tags.test.ts`

**Interfaces:**
- Consumes: `syncUserGroupTag`, `isGroupTagId`, `groupTagId`, `createTestDb`.
- Produces: `GET /v1/tags` liefert zusätzlich `groupId: string | null` (steht durch das Schema automatisch in der Drizzle-Zeile; per Test absichern). `DELETE /v1/tags/:id` antwortet **409** `{ error: 'Gruppen-Tags können nicht gelöscht werden' }`, wenn `group_id` gesetzt ist. `PUT /v1/users/:uid/tags` akzeptiert Body `{ tag_ids: string[] }` **und** `{ tagIds: string[] }` (Web sendet `tag_ids`, App evtl. `tagIds`).

- [ ] **Step 1: Failing tests:**
  - `PUT /:uid/group` (`group_id: 'g2'`): Person hat danach `grp-g2` und nicht mehr `grp-g1`; mit `null`: kein `grp-`-Tag mehr
  - Rollenwechsel zu `miniteam` (setzt `group_id` auf null): `grp-` Tag weg
  - `PUT /:uid/tags` mit `tag_ids: ['bus16']` für Person in g1: danach `bus16` **und** `grp-g1` (Gruppen-Tag bleibt); mit `tag_ids: ['grp-g2']` (fremde Gruppe): wird ignoriert, `grp-g2` nicht gesetzt; mit `tagIds` statt `tag_ids` funktioniert dasselbe
  - `DELETE /v1/tags/grp-g1` → 409 und Tag bleibt bestehen; ein normaler Tag wird weiter gelöscht (200)
- [ ] **Step 2: Run:** FAIL.
- [ ] **Step 3: Umsetzen:** `syncUserGroupTag` an allen genannten `group_id`-Stellen; `PUT /:uid/tags`: Eingabe filtern (`!isGroupTagId`), Ersetzen nur für Nicht-Gruppen-Tags (statt `delete … where user_id` künftig nur Zuordnungen ohne `grp-%`), danach Gruppen-Tag aus der aktuellen Gruppe der Person sicherstellen (`syncUserGroupTag(db, uid, target.groupId)`).
- [ ] **Step 4: Run:** PASS.
- [ ] **Step 5: Commit** (`feat(worker): sync group tags on user changes, protect group tags`).

### Task 5: `GET /v1/users` liefert Tags

**Files:**
- Modify: `worker/src/routes/users.ts` (`usersRouter.get('/')`, ~860–890)
- Test: `worker/src/routes/users-tags.test.ts` (ergänzen)

**Interfaces:**
- Produces: jedes Nutzerobjekt bekommt `tags: Array<{ id: string; name: string; groupId: string | null; dioceseId: string | null }>` (leeres Array, wenn keine). Eine einzige Abfrage über `user_tags` ⨝ `tags` für alle zurückgegebenen Uids (kein Query pro Person).

- [ ] **Step 1: Failing test:** Admin ruft `GET /` auf; Person in g1 mit zusätzlichem `bus16` hat `tags` mit genau diesen zwei Einträgen (Name, `groupId` von `grp-g1` = `g1`, von `bus16` = `null`); Person ohne Tags hat `[]`.
- [ ] **Step 2: Run:** FAIL.
- [ ] **Step 3: Implementieren** (Abfrage mit `inArray(userTags.userId, uids)`; bei mehr als 100 Uids in Blöcken von 100 abfragen wegen D1-Grenze für gebundene Parameter).
- [ ] **Step 4: Run:** `cd worker && npx vitest run && npm run typecheck` → alles PASS, keine Typfehler.
- [ ] **Step 5: Commit** (`feat(worker): include tags in user list`).

---

## Webseite

### Task 6: Typen, API-Mapping und Filter-Hilfsfunktionen

**Files:**
- Modify: `src/types.ts` (`Tag.groupId?: string | null`), `src/api/users.ts` (`ApiUser.tags?: Tag[]`, `fetchAllUsers` mappt `tags: u.tags ?? []`)
- Create: `src/lib/tagFilter.ts`, `src/lib/tagFilter.test.ts`

**Interfaces:**
- Produces (`tagFilter.ts`):
  - `isGroupTag(tag: Pick<Tag, 'groupId'>): boolean`
  - `filterUsersByTags(users: AppUser[], selectedTagIds: string[]): AppUser[]`: leere Auswahl → alle; sonst Personen mit **mindestens einem** der Tags (ODER)

- [ ] **Step 1: Failing tests:** `isGroupTag({ groupId: 'g1' }) === true`, `isGroupTag({ groupId: null }) === false`, `isGroupTag({}) === false`; `filterUsersByTags`: leere Auswahl gibt alle zurück; Auswahl `['a']` gibt nur Personen mit Tag a; Auswahl `['a','b']` gibt Personen mit a **oder** b; Person ohne `tags` (undefined) wird bei nichtleerer Auswahl ausgeschlossen.
- [ ] **Step 2: Run:** `npx vitest run src/lib/tagFilter.test.ts` → FAIL.
- [ ] **Step 3: Implementieren** und Typen/Mapping ergänzen.
- [ ] **Step 4: Run:** PASS und `npm run typecheck` ohne Fehler.
- [ ] **Step 5: Commit** (`feat(web): tag types and user tag filter`).

### Task 7: Nutzerliste: Tag-Filter und gesperrte Gruppen-Tags

**Files:**
- Modify: `src/pages/UsersPage.tsx` (`TagEditModal` ~28–125, Filterleiste der Liste, Tag-Spalte ~876)

**Interfaces:**
- Consumes: `isGroupTag`, `filterUsersByTags`, `Tag.groupId`.

- [ ] **Step 1: `TagEditModal`:** Gruppen-Tags werden als gewählt und nicht klickbar dargestellt (`disabled`, `cursor-not-allowed`, Zusatz `title="Wird automatisch über die Gruppe vergeben"`), `toggleTag` ignoriert sie, und `onSave` sendet nur Nicht-Gruppen-Tags.
- [ ] **Step 2: Filterleiste:** über der Nutzertabelle eine Tag-Auswahl (Chips aller Tags aus `allTags`, Mehrfachauswahl, Hinweis „Personen mit mindestens einem der Tags") plus bestehende Suche beibehalten; die angezeigte Liste = bestehende Filter, dann `filterUsersByTags`. Zustand `selectedTagIds` lokal in der Seite.
- [ ] **Step 3: Tag-Spalte:** Gruppen-Tags in der Tabelle optisch von normalen unterscheiden (z. B. `bg-slate-100 text-slate-700` statt Blau), damit sofort erkennbar ist, welche automatisch sind.
- [ ] **Step 4: Verifizieren:** `npm run typecheck && npm test` → grün. Dann `npm run dev` gegen das lokal laufende Backend (`wrangler dev` im Worker, `VITE_API_URL` setzen): Gruppe anlegen → Tag erscheint in der Tag-Liste; Person per Code beitreten lassen → Tag steht ohne Neuladen-Aktion außer Aktualisieren der Nutzerliste in deren Zeile; Filter auf diesen Tag zeigt die Person; im Tag-Dialog lässt sich der Gruppen-Tag nicht abwählen. Bitte im Browser prüfen und ehrlich berichten, falls etwas davon nicht geprüft werden konnte.
- [ ] **Step 5: Commit** (`feat(web): filter users by tag, lock group tags`).

---

## Self-Review

- **Spec-Abdeckung:** Tag je Gruppe (Task 1–3), Beitritt setzt Tag (3), Wechsel/Entfernen (3, 4), Migration (2), Sperren/409 (4, 7), Filter (6, 7), Anzeige in Nutzerliste (5, 7), ODER (6; Backend unverändert), Ankündigungen übernehmen Gruppen-Tags unverändert, da normale Tag-Zeilen (kein Task nötig).
- **Gefundene Lücken im Bestand, im Plan behoben:** `tag_ids` vs. `tagIds` (Task 4), `GET /v1/users` ohne Tags (Task 5, 6).
- **Nicht im Plan:** Mobile-App-Anzeige des Tags (nicht Teil der Freigabe); Tag-Spalte `created_by = 'system'` ist eine Konvention, kein Fremdschlüssel.
- **Offen für die Ausführung:** `createTestDb` auf `node:sqlite` hängt von Node ≥ 22.5 ab (hier 22.23.3), Fallback in Task 1 Step 1 beschrieben.
