export type UserRole = 'participant' | 'leader' | 'miniteam' | 'malteser' | 'admin'
export type AnnouncementPriority = 'info' | 'important' | 'critical'
export type LocationType = 'venue' | 'water' | 'medical' | 'shade' | 'transport' | 'spiritual'
export type EmergencyType = 'emergency' | 'lost' | 'unwell'
export type EmergencySubtype = 'heat' | 'injury' | 'nausea'
export type EmergencyStatus = 'open' | 'in_progress' | 'resolved'

export interface Tag {
  id: string
  name: string
  dioceseId?: string | null
  groupId?: string | null
  /** Rolle, zu der dieser Tag automatisch gehört (Miniteam, Leiter, Malteser). */
  role?: UserRole | null
  createdBy: string
  createdAt: string
}

export type AuthMethod = 'group_code' | 'account' | 'passkey' | 'google' | 'apple' | 'none'

export interface AppUser {
  uid: string
  name: string
  role: UserRole
  groupId: string | null
  phone: string | null
  dioceseId: string | null
  /** Bistums-Admin: Miniteam-Mitglied, das das Design seines Bistums ändern darf. */
  isDioceseAdmin?: boolean
  matrixUserId: string | null
  matrixUsername: string | null
  hasAccount: boolean
  /** Anonymes Gerät (Beitritt per Gruppencode, kein Login). Unabhängig von hasAccount. */
  isAnonymous: boolean
  /** Optional vom Backend geliefert; sonst aus isAnonymous/hasAccount abgeleitet (siehe lib/authMethod). */
  authMethod?: AuthMethod
  fcmToken: string | null
  mustChangePassword: number
  blocked: number
  showInContacts: boolean
  lastSeenAt: number | null
  createdAt: string
  updatedAt: string
  tags?: Tag[]
}

export interface Group {
  id: string
  name: string
  dioceseId: string | null
  primaryLeaderId: string | null
  leaderId: string | null
  leaderName: string | null
  leaderPhone: string | null
  leaderCount: number
}

export interface AppLocation {
  id: string
  name: string
  type: LocationType
  lat: number
  lng: number
  description: string | null
  offlineExport: number
}

export interface GroupMember {
  uid: string
  name: string
  phone: string | null
  role: UserRole
}

export interface Announcement {
  id: string
  text: string
  priority: AnnouncementPriority
  targetGroupIds: string[]
  targetRoles: UserRole[]
  createdBy: string
  createdAt: number
  isRead: boolean
  archivedAt: number | null
  targetTagIds?: string[]
  targetTags?: Tag[]
  requiresAcknowledgment?: boolean
  acknowledgmentTargetRoles?: UserRole[]
  /** Bestimmte Gruppen, von denen eine Rückmeldung angefordert wird (Backend-Vertrag, siehe api/announcements.ts). */
  acknowledgmentTargetGroupIds?: string[]
  acknowledgmentCount?: number
  /** Anzahl der Personen, von denen eine Rückmeldung angefordert wurde (nur für Verwaltende). */
  acknowledgmentTotal?: number
}

/** Eine Person, von der eine Rückmeldung angefordert wurde, samt Status. */
export interface AcknowledgmentRecipient {
  uid: string
  name: string
  role: UserRole
  groupId: string | null
  groupName: string | null
  /** Unix-Sekunden; null = noch nicht geantwortet. */
  acknowledgedAt: number | null
}

export interface EmergencyReport {
  id: string
  type: EmergencyType
  subtype: EmergencySubtype | null
  reporterUid: string
  reporterName: string
  reporterPhone: string | null
  groupId: string | null
  groupName: string | null
  groupLeaders: Array<{
    name: string
    phone: string | null
  }>
  dioceseId?: string | null
  lat: number | null
  lng: number | null
  status: EmergencyStatus
  createdAt: number
  /** UID des Übernehmers (gesetzt, sobald der Notfall übernommen wurde). */
  assignedTo: string | null
  /** Voller Name des Übernehmers – im UI nur als Kürzel anzeigen (siehe lib/initials). */
  assignedToName?: string
  /** Abschlussnotiz „Was wurde gemacht?“ (Feld `resolvedNote` am Backend). */
  resolvedNote?: string
  /** ISO-Zeitstempel, falls der Notfall archiviert wurde. */
  archivedAt?: string | null
}

export interface AppEvent {
  id: string
  title: string
  description: string
  startDate: number
  endDate: number
  locationId: string | null
  targetRoles: string  // JSON string from DB — parse before use
  targetGroupIds: string // JSON string from DB — parse before use
  groupId: string | null
  createdBy: string
  createdAt: number
}

export interface Diocese {
  id: string
  name: string
  sortOrder: number
  /** Design der Website für dieses Bistum; `null`/fehlt = Standard (SAP). */
  theme?: { theme: 'sap' | 'uber' | 'gamma' | 'paypal' | 'mydealz'; accent: string | null } | null
}

/** Kategorie eines Kontakts (eigenes Kontaktmodell, unabhängig von Benutzerkonten). */
export type ContactCategory = 'group_leader' | 'sink' | 'emergency' | 'other'

/**
 * Kontakt der Kontaktliste. Bewusst KEIN Verweis auf ein Benutzerkonto (uid):
 * Kontakte werden unabhängig von der Benutzerverwaltung geführt.
 */
export interface Contact {
  id: string
  name: string
  category: ContactCategory
  email: string | null
  phone: string | null
  /** Freitext, z. B. Funktion oder Erreichbarkeit ("Sammelstelle Petersplatz, 8–20 Uhr"). */
  note: string | null
  groupId: string | null
  dioceseId: string | null
  /** Rollen, denen der Kontakt in der App angezeigt wird (Miniteam/Admin sehen immer alle). */
  visibleToRoles: UserRole[]
}

export interface AuditLogEntry {
  id: string
  actorUid: string | null
  actorName: string
  actorRole: string
  action: string
  entityType: string
  entityId: string | null
  summary: string
  details: Record<string, unknown>
  createdAt: number
}

export interface AuditLogPage {
  entries: AuditLogEntry[]
  nextCursor: string | null
}

export type MatrixRoomKind = 'hotel' | 'diocese' | 'group'

/** Matrix-Raum für Leiter, geordnet nach Hotel, Bistum oder Gruppe (Backend-Vertrag: api/matrixRooms.ts). */
export interface MatrixRoom {
  id: string
  name: string
  kind: MatrixRoomKind
  /** Bistums-ID (diocese), Gruppen-ID (group) oder null (hotel). */
  refId: string | null
  matrixRoomId: string | null
  leaderUids: string[]
}
