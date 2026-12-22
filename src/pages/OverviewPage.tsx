import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createPersonWithoutAccount, fetchAllUsers, updateUserAssignment } from '../api/users'
import { createGroup, fetchGroups, setGroupLeaderRole, setPrimaryGroupLeader, updateGroup } from '../api/groups'
import { createDiocese, fetchDioceses } from '../api/dioceses'
import { fetchEmergencyReports } from '../api/emergency'
import { useAuth } from '../context/AuthContext'
import { inviteCodeQueryKey } from '../components/GroupInviteCode'
import { OrganizationTree, type OrganizationMove } from '../components/OrganizationTree'
import type { AppUser, Group } from '../types'

const roleName: Record<AppUser['role'], string> = {
  participant: 'Teilnehmer/in',
  leader: 'Leiter/in',
  miniteam: 'Mini-Team',
  malteser: 'Malteser',
  admin: 'Admin',
}

function dioceseIdFromName(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

type KpiIconName = 'people' | 'person' | 'leader' | 'phone' | 'groups' | 'emergency' | 'team' | 'diocese'

interface Kpi {
  label: string
  value: number
  icon: KpiIconName
  warn?: boolean
}

interface RoleSlice {
  label: string
  count: number
  color: string
}

// Abstufungen der Akzentfarbe (wie das Ring-Diagramm der Vorlage). Sie lesen die
// Design-Variablen, folgen also dem gewählten Design und dem dunklen Modus.
const SERIES_COLORS = [
  'rgb(var(--c-primary))',
  'rgb(var(--c-primary) / 0.55)',
  'rgb(var(--c-sky))',
  'rgb(var(--c-ink-lead))',
  'rgb(var(--c-primary) / 0.25)',
  'rgb(var(--c-hairline-strong))',
]

const KPI_ICON_PATHS: Record<KpiIconName, string> = {
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  person: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  leader: 'm12 3 2.7 5.5 6 .9-4.3 4.2 1 6L12 16.8l-5.4 2.8 1-6-4.3-4.2 6-.9L12 3Z',
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z',
  groups: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 20v-1.5A4.5 4.5 0 0 1 8 14h2a4.5 4.5 0 0 1 4.5 4.5V20M17.5 10a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM16 13h1.5a4 4 0 0 1 4 4v1',
  emergency: 'M13 2 4.7 13h6.8l-.5 9L19.3 11h-6.8L13 2Z',
  team: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z',
  diocese: 'M12 2v4M10 4h4M5 21V11l7-5 7 5v10M9 21v-5a3 3 0 0 1 6 0v5M3 21h18',
}

function KpiIcon({ name }: { name: KpiIconName }) {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={KPI_ICON_PATHS[name]} />
    </svg>
  )
}

function groupInitials(name: string) {
  return name
    .replace(/^(St\.|Sankt|Hl\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || '?'
}

/** Ring-Diagramm der Rollen; die Summe steht in der Mitte. */
function RoleDonut({ roles, total }: { roles: RoleSlice[]; total: number }) {
  const radius = 70
  const circumference = 2 * Math.PI * radius
  const slices = roles.filter(r => r.count > 0)
  let offset = 0

  return (
    <div className="relative h-[200px] w-[200px] shrink-0">
      <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90" role="img" aria-label={`Rollenverteilung, ${total} Personen`}>
        <circle cx="100" cy="100" r={radius} fill="none" stroke="rgb(var(--c-band))" strokeWidth="30" />
        {total > 0 && slices.map(r => {
          const length = (r.count / total) * circumference
          const dash = (
            <circle
              key={r.label}
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke={r.color}
              strokeWidth="30"
              strokeDasharray={`${length} ${circumference - length}`}
              strokeDashoffset={-offset}
            />
          )
          offset += length
          return dash
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="text-[13px] text-muted">Personen</p>
        <p className="font-display text-[28px] font-semibold leading-tight tabular-nums text-ink">{total}</p>
      </div>
    </div>
  )
}

export function OverviewPage() {
  const queryClient = useQueryClient()
  const { appUser } = useAuth()
  const [moveMessage, setMoveMessage] = useState<string | null>(null)
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null)
  const [newGroupDioceseId, setNewGroupDioceseId] = useState<string | null>(null)
  const [newGroupName, setNewGroupName] = useState('')
  const [newPersonDioceseId, setNewPersonDioceseId] = useState<string | null>(null)
  const [newPersonName, setNewPersonName] = useState('')
  const [newPersonPhone, setNewPersonPhone] = useState('')
  const [showCreateDiocese, setShowCreateDiocese] = useState(false)
  const [newDioceseName, setNewDioceseName] = useState('')
  const { data: users = [], isLoading: loadingUsers } = useQuery({
    queryKey: ['users'],
    queryFn: fetchAllUsers,
    refetchInterval: 30_000,
  })
  const { data: groups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: fetchGroups,
    refetchInterval: 30_000,
  })
  const { data: dioceses = [] } = useQuery({
    queryKey: ['dioceses'],
    queryFn: fetchDioceses,
    refetchInterval: 30_000,
  })
  const { data: reports = [] } = useQuery({
    queryKey: ['emergency'],
    queryFn: fetchEmergencyReports,
    refetchInterval: 15_000,
    enabled: appUser?.role === 'miniteam' || appUser?.role === 'admin',
  })

  const isMiniteam = appUser?.role === 'miniteam'
  const isLeader = appUser?.role === 'leader'
  const isDioceseScoped = isMiniteam || isLeader
  const visibleUsers = useMemo(
    () => isLeader
      ? users.filter(user => user.groupId === appUser.groupId)
      : isMiniteam
        ? users.filter(user => user.dioceseId === appUser.dioceseId)
        : users,
    [appUser?.dioceseId, appUser?.groupId, isLeader, isMiniteam, users],
  )
  const visibleGroups = useMemo(
    () => isLeader
      ? groups.filter(group => group.id === appUser.groupId)
      : isMiniteam
        ? groups.filter(group => group.dioceseId === appUser.dioceseId)
        : groups,
    [appUser?.dioceseId, appUser?.groupId, groups, isLeader, isMiniteam],
  )
  const visibleDioceses = useMemo(
    () => isDioceseScoped ? dioceses.filter(diocese => diocese.id === appUser.dioceseId) : dioceses,
    [appUser?.dioceseId, dioceses, isDioceseScoped],
  )
  const ownDiocese = isDioceseScoped ? visibleDioceses[0] : null
  const ownGroup = isLeader ? visibleGroups[0] : null
  const organizationUsers = useMemo(
    () => visibleUsers.filter(user => user.role !== 'admin'),
    [visibleUsers],
  )
  const selectedPerson = selectedPersonId
    ? visibleUsers.find(user => user.uid === selectedPersonId) ?? null
    : null
  const selectedPersonGroup = selectedPerson?.groupId
    ? visibleGroups.find(group => group.id === selectedPerson.groupId) ?? null
    : null
  const selectedPersonDiocese = selectedPerson?.dioceseId
    ? visibleDioceses.find(diocese => diocese.id === selectedPerson.dioceseId) ?? null
    : null
  const visibleReports = useMemo(
    () => isMiniteam ? reports.filter(report => report.dioceseId === appUser.dioceseId) : reports,
    [appUser?.dioceseId, isMiniteam, reports],
  )


  const usersByGroup = useMemo(() => {
    const m = new Map<string | null, number>()
    for (const u of visibleUsers) m.set(u.groupId, (m.get(u.groupId) ?? 0) + 1)
    return m
  }, [visibleUsers])

  const totalUsers = visibleUsers.length
  const totalGroups = visibleGroups.length
  const totalDioceses = visibleDioceses.length
  const activeEmergencies = visibleReports.filter(r => r.status !== 'resolved').length
  const participants = visibleUsers.filter(u => u.role === 'participant' && !u.isAnonymous).length
  const anonymousDevices = visibleUsers.filter(u => u.isAnonymous).length
  const leaders = visibleUsers.filter(u => u.role === 'leader').length
  const miniteams = visibleUsers.filter(u => u.role === 'miniteam').length
  const malteser = visibleUsers.filter(u => u.role === 'malteser').length
  const admins = visibleUsers.filter(u => u.role === 'admin').length
  const blocked = visibleUsers.filter(u => u.blocked).length
  const withoutAssignment = visibleUsers.filter(u =>
    !u.groupId && u.role !== 'miniteam' && u.role !== 'malteser' && u.role !== 'admin',
  ).length
  const withoutDiocese = visibleUsers.filter(u => !u.dioceseId).length
  const withoutPhone = visibleUsers.filter(u => !u.phone && !u.isAnonymous).length

  const moveMutation = useMutation({
    mutationFn: async (move: OrganizationMove) => {
      if (move.type === 'group') {
        const group = visibleGroups.find(candidate => candidate.id === move.groupId)
        if (!group) throw new Error('Gruppe wurde nicht gefunden.')
        await updateGroup(group.id, group.name, move.dioceseId)
        return
      }
      await updateUserAssignment(move.uid, move.type === 'person-to-group'
        ? { kind: 'group', groupId: move.groupId }
        : move.type === 'person-to-miniteam'
          ? { kind: 'miniteam', dioceseId: move.dioceseId }
          : { kind: 'malteser', dioceseId: move.dioceseId })
    },
    onMutate: async move => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ['users'] }),
        queryClient.cancelQueries({ queryKey: ['groups'] }),
      ])
      const previousUsers = queryClient.getQueryData<AppUser[]>(['users'])
      const previousGroups = queryClient.getQueryData<Group[]>(['groups'])

      if (move.type === 'group') {
        queryClient.setQueryData<Group[]>(['groups'], current => current?.map(group =>
          group.id === move.groupId ? { ...group, dioceseId: move.dioceseId } : group,
        ))
        queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
          user.groupId === move.groupId ? { ...user, dioceseId: move.dioceseId } : user,
        ))
      } else if (move.type === 'person-to-group') {
        queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
          user.uid === move.uid
            ? {
                ...user,
                groupId: move.groupId,
                dioceseId: move.dioceseId,
                role: user.role === 'miniteam' || user.role === 'malteser' ? 'participant' : user.role,
              }
            : user,
        ))
      } else if (move.type === 'person-to-miniteam') {
        queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
          user.uid === move.uid
            ? { ...user, groupId: null, dioceseId: move.dioceseId, role: 'miniteam' }
            : user,
        ))
      } else {
        queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
          user.uid === move.uid
            ? { ...user, groupId: null, dioceseId: move.dioceseId, role: 'malteser' }
            : user,
        ))
      }

      return { previousUsers, previousGroups }
    },
    onSuccess: async (_, move) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['tags'] }),
      ])
      const person = 'uid' in move ? visibleUsers.find(user => user.uid === move.uid) : null
      const group = move.type === 'group'
        ? visibleGroups.find(candidate => candidate.id === move.groupId)
        : move.type === 'person-to-group'
          ? visibleGroups.find(candidate => candidate.id === move.groupId)
          : null
      const diocese = visibleDioceses.find(candidate => candidate.id === move.dioceseId)
      setMoveMessage(move.type === 'group'
        ? `${group?.name ?? 'Gruppe'} wurde nach ${diocese?.name ?? 'Bistum'} verschoben. Alle Mitglieder wurden mit umgetragen.`
        : move.type === 'person-to-group'
          ? `${person?.name ?? 'Person'} gehört jetzt zu ${group?.name ?? 'der Gruppe'} in ${diocese?.name ?? 'dem Bistum'}.`
          : move.type === 'person-to-miniteam'
            ? `${person?.name ?? 'Person'} gehört jetzt zum Mini-Team von ${diocese?.name ?? 'dem Bistum'}.`
            : `${person?.name ?? 'Person'} gehört jetzt zu den Maltesern von ${diocese?.name ?? 'dem Bistum'}.`)
    },
    onError: (error, _move, context) => {
      if (context?.previousUsers) queryClient.setQueryData(['users'], context.previousUsers)
      if (context?.previousGroups) queryClient.setQueryData(['groups'], context.previousGroups)
      setMoveMessage(error instanceof Error ? error.message : 'Verschieben fehlgeschlagen.')
    },
  })

  const primaryLeaderMutation = useMutation({
    mutationFn: ({ groupId, leaderId }: { groupId: string; leaderId: string }) =>
      setPrimaryGroupLeader(groupId, leaderId),
    onMutate: async ({ groupId, leaderId }) => {
      await queryClient.cancelQueries({ queryKey: ['groups'] })
      const previousGroups = queryClient.getQueryData<Group[]>(['groups'])
      const leader = visibleUsers.find(user => user.uid === leaderId)
      queryClient.setQueryData<Group[]>(['groups'], current => current?.map(group =>
        group.id === groupId
          ? {
              ...group,
              primaryLeaderId: leaderId,
              leaderId,
              leaderName: leader?.name ?? group.leaderName,
              leaderPhone: leader?.phone ?? group.leaderPhone,
            }
          : group,
      ))
      return { previousGroups, leaderName: leader?.name }
    },
    onSuccess: async (_, _variables, context) => {
      await queryClient.invalidateQueries({ queryKey: ['groups'] })
      setMoveMessage(`${context?.leaderName ?? 'Die Person'} ist jetzt Hauptkontakt der Gruppe.`)
    },
    onError: (error, _variables, context) => {
      if (context?.previousGroups) queryClient.setQueryData(['groups'], context.previousGroups)
      setMoveMessage(error instanceof Error ? error.message : 'Hauptkontakt konnte nicht gespeichert werden.')
    },
  })

  const leaderRoleMutation = useMutation({
    mutationFn: ({ groupId, userId, assign }: { groupId: string; userId: string; assign: boolean }) =>
      setGroupLeaderRole(groupId, userId, assign),
    onMutate: async ({ groupId, userId, assign }) => {
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ['users'] }),
        queryClient.cancelQueries({ queryKey: ['groups'] }),
      ])
      const previousUsers = queryClient.getQueryData<AppUser[]>(['users'])
      const previousGroups = queryClient.getQueryData<Group[]>(['groups'])
      const person = visibleUsers.find(user => user.uid === userId)
      const group = visibleGroups.find(candidate => candidate.id === groupId)
      const replacement = !assign && group?.primaryLeaderId === userId
        ? visibleUsers.find(user => user.groupId === groupId && user.role === 'leader' && user.uid !== userId)
        : null

      queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
        user.uid === userId ? { ...user, role: assign ? 'leader' : 'participant' } : user,
      ))
      queryClient.setQueryData<Group[]>(['groups'], current => current?.map(candidate => {
        if (candidate.id !== groupId) return candidate
        const becomesPrimary = assign && candidate.leaderCount === 0
        const losesPrimary = !assign && candidate.primaryLeaderId === userId
        return {
          ...candidate,
          leaderCount: Math.max(0, candidate.leaderCount + (assign ? 1 : -1)),
          primaryLeaderId: becomesPrimary ? userId : losesPrimary ? replacement?.uid ?? null : candidate.primaryLeaderId,
          leaderId: becomesPrimary ? userId : losesPrimary ? replacement?.uid ?? null : candidate.leaderId,
          leaderName: becomesPrimary ? person?.name ?? null : losesPrimary ? replacement?.name ?? null : candidate.leaderName,
          leaderPhone: becomesPrimary ? person?.phone ?? null : losesPrimary ? replacement?.phone ?? null : candidate.leaderPhone,
        }
      }))
      return { previousUsers, previousGroups, personName: person?.name }
    },
    onSuccess: async (_, variables, context) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
      ])
      setMoveMessage(variables.assign
        ? `${context?.personName ?? 'Die Person'} hat jetzt die Leitungsrolle in der Gruppe.`
        : `${context?.personName ?? 'Die Person'} ist jetzt wieder Teilnehmer/in.`)
    },
    onError: (error, _variables, context) => {
      if (context?.previousUsers) queryClient.setQueryData(['users'], context.previousUsers)
      if (context?.previousGroups) queryClient.setQueryData(['groups'], context.previousGroups)
      setMoveMessage(error instanceof Error ? error.message : 'Leiterrolle konnte nicht geändert werden.')
    },
  })

  const createGroupMutation = useMutation({
    mutationFn: ({ name, dioceseId }: { name: string; dioceseId: string }) =>
      createGroup(name, dioceseId),
    onSuccess: async created => {
      queryClient.setQueryData(inviteCodeQueryKey(created.id), created.invite_code)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['tags'] }),
      ])
      setMoveMessage(`${created.name} wurde angelegt. Den Beitrittscode findest du unter „Gruppen“.`)
      setNewGroupName('')
      setNewGroupDioceseId(null)
    },
  })

  const createDioceseMutation = useMutation({
    mutationFn: (name: string) => createDiocese(dioceseIdFromName(name), name),
    onSuccess: async created => {
      await queryClient.invalidateQueries({ queryKey: ['dioceses'] })
      setMoveMessage(`${created.name} wurde angelegt.`)
      setNewDioceseName('')
      setShowCreateDiocese(false)
    },
  })

  const createPersonMutation = useMutation({
    mutationFn: ({ name, dioceseId, phone }: { name: string; dioceseId: string; phone?: string }) =>
      createPersonWithoutAccount(name, dioceseId, phone),
    onSuccess: async created => {
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      setMoveMessage(`${created.name} wurde ohne App-Konto angelegt und kann jetzt zugeordnet werden.`)
      setNewPersonName('')
      setNewPersonPhone('')
      setNewPersonDioceseId(null)
    },
  })

  const kpis: Kpi[] = isLeader ? [
    { label: 'Personen', value: totalUsers, icon: 'people' },
    { label: 'Teilnehmende', value: participants, icon: 'person' },
    { label: 'Leitende', value: leaders, icon: 'leader' },
    { label: 'Ohne Telefon', value: withoutPhone, icon: 'phone', warn: withoutPhone > 0 },
  ] : isMiniteam ? [
    { label: 'Personen', value: totalUsers, icon: 'people' },
    { label: 'Gruppen', value: totalGroups, icon: 'groups' },
    { label: 'Aktive Notfälle', value: activeEmergencies, icon: 'emergency', warn: activeEmergencies > 0 },
    { label: 'Leitende', value: leaders, icon: 'leader' },
    { label: 'Mini-Team', value: miniteams, icon: 'team' },
  ] : [
    { label: 'Personen', value: totalUsers, icon: 'people' },
    { label: 'Gruppen', value: totalGroups, icon: 'groups' },
    { label: 'Bistümer', value: totalDioceses, icon: 'diocese' },
    { label: 'Aktive Notfälle', value: activeEmergencies, icon: 'emergency', warn: activeEmergencies > 0 },
    { label: 'Leitende', value: leaders, icon: 'leader' },
  ]

  const roles: RoleSlice[] = (isLeader ? [
    { label: 'Teilnehmende', count: participants },
    { label: 'Geräte ohne Konto', count: anonymousDevices },
    { label: 'Leitende', count: leaders },
  ] : [
    { label: 'Teilnehmende', count: participants },
    { label: 'Geräte ohne Konto', count: anonymousDevices },
    { label: 'Leitende', count: leaders },
    { label: 'Miniteam', count: miniteams },
    { label: 'Malteser', count: malteser },
    { label: 'Admin', count: admins },
  ]).map((role, index) => ({ ...role, color: SERIES_COLORS[index % SERIES_COLORS.length] }))

  const completeness = isLeader ? [
    { label: 'Ohne Telefon', value: withoutPhone },
    { label: 'Gesperrt', value: blocked },
  ] : [
    { label: 'Ohne Zuordnung', value: withoutAssignment },
    { label: 'Ohne Bistum', value: withoutDiocese },
    { label: 'Ohne Telefon', value: withoutPhone },
    { label: 'Gesperrt', value: blocked },
  ]

  if (loadingUsers) {
    return (
      <div className="p-8 text-muted text-[15px]">Lade…</div>
    )
  }

  const showDioceseList = !isLeader && visibleDioceses.length > 0
  const dioceseStats = visibleDioceses.map(d => {
    const dUsers = visibleUsers.filter(u => u.dioceseId === d.id)
    return {
      id: d.id,
      name: d.name,
      people: dUsers.length,
      leaders: dUsers.filter(u => u.role === 'leader').length,
      groups: visibleGroups.filter(g => g.dioceseId === d.id).length,
    }
  })
  const largestDiocese = Math.max(1, ...dioceseStats.map(d => d.people))

  return (
    <div className="space-y-4 p-4 sm:space-y-6 sm:p-6 xl:p-8">
      <p className="text-[13px] text-muted">
        {ownGroup
          ? `${ownGroup.name} · ${ownDiocese?.name ?? 'Bistum'} · `
          : ownDiocese
            ? `${ownDiocese.name} · `
            : 'Rom 2028 · '}Aktualisiert alle 30 s
      </p>

      {/* Kennzahlen */}
      {/* Raster ohne Lücken: 4 Karten 2×2 → 4; 5 Karten 2+2+1 (breit) → 3+2 → 5 */}
      <div className={`grid gap-3 sm:gap-4 ${isLeader ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2 md:grid-cols-6 2xl:grid-cols-5'}`}>
        {kpis.map((k, index) => (
          <div
            key={k.label}
            className={`rounded-2xl border p-4 sm:p-5 ${k.warn ? 'border-red-200 bg-red-50' : 'border-hairline bg-surface'} ${
              isLeader ? '' : index < 3 ? 'md:col-span-2 2xl:col-span-1' : index === 3 ? 'md:col-span-3 2xl:col-span-1' : 'col-span-2 md:col-span-3 2xl:col-span-1'
            }`}
          >
            <span className={`grid h-10 w-10 place-items-center rounded-xl sm:h-11 sm:w-11 ${k.warn ? 'bg-red-600 text-white' : 'bg-band text-ink'}`}>
              <KpiIcon name={k.icon} />
            </span>
            <p className={`mt-4 text-[13px] sm:mt-6 sm:text-[14px] ${k.warn ? 'text-red-700' : 'text-muted'}`}>{k.label}</p>
            <p className={`mt-1 font-display text-[26px] font-semibold leading-none tabular-nums sm:text-[30px] ${k.warn ? 'text-red-700' : 'text-ink'}`}>
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Rollenverteilung + Vollständigkeit */}
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6 xl:col-span-2" aria-labelledby="roles-title">
          <h3 id="roles-title" className="text-[18px] font-semibold text-ink">Rollenverteilung</h3>
          <p className="mt-1 text-[14px] text-muted">
            Wer {isLeader ? 'in deiner Gruppe' : isMiniteam ? 'in deinem Bistum' : 'bei Rom 2028'} welche Rolle hat
          </p>
          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
            <RoleDonut roles={roles} total={totalUsers} />
            <ul className="w-full flex-1 divide-y divide-hairline">
              {roles.map(r => (
                <li key={r.label} className="flex items-center gap-3 py-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden="true" />
                  <span className="flex-1 text-[14px] text-body">{r.label}</span>
                  <span className="text-[14px] font-semibold tabular-nums text-ink">{r.count}</span>
                  <span className="w-12 text-right text-[13px] tabular-nums text-muted">
                    {totalUsers > 0 ? `${Math.round((r.count / totalUsers) * 100)} %` : '–'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6" aria-labelledby="completeness-title">
          <h3 id="completeness-title" className="text-[18px] font-semibold text-ink">Vollständigkeit</h3>
          <p className="mt-1 text-[14px] text-muted">Was bei Personen noch fehlt</p>
          <ul className="mt-4 md:grid md:grid-cols-2 md:gap-x-10 xl:block">
            {completeness.map(item => (
              <li key={item.label} className="flex items-center justify-between gap-3 border-t border-hairline py-3.5 first:border-t-0 md:[&:nth-child(2)]:border-t-0 xl:[&:nth-child(2)]:border-t">
                <span className="text-[14px] font-medium text-ink">{item.label}</span>
                {item.value > 0 ? (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[13px] font-semibold tabular-nums text-[#dc2626]">{item.value}</span>
                ) : (
                  <span className="rounded-full bg-[#f0faf4] px-2.5 py-0.5 text-[13px] font-semibold text-[#166534]">Vollständig</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Struktur */}
      <section className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6" aria-labelledby="structure-title">
        <h3 id="structure-title" className="text-[18px] font-semibold text-ink">Struktur</h3>
        <p className="mt-1 text-[14px] text-muted">
          {isLeader ? 'Bistum → eigene Gruppe → Leitung und Mitglieder' : 'Bistümer → Gruppen / Mini-Teams / Malteser → Personen'}
        </p>
        <p className="mb-4 mt-4 text-[13px] text-body">
          Große Bereiche starten kompakt. Klappe sie am Pfeil auf, um alle Namen zu sehen; Personen bleiben einzeln auswählbar und verschiebbar.
        </p>
        {(appUser?.role === 'admin' || appUser?.role === 'miniteam') && (
          <p className="mb-4 text-[13px] text-body">
            Ziehe Gruppen am Griff auf ein Bistum und Personen auf eine Gruppe, das Mini-Team oder die Malteser.
            Mit L+ weist du die Leiterrolle zu; der Stern markiert den Hauptkontakt.
            Mit P+ legst du Personen ohne Konto an, mit G+ Gruppen und als Admin an der Wurzel weitere Bistümer.
          </p>
        )}
        {moveMessage && (
          <div
            role="status"
            className={`mb-4 rounded-lg border px-3 py-2 text-[12px] ${moveMutation.isError || primaryLeaderMutation.isError || leaderRoleMutation.isError || createGroupMutation.isError || createDioceseMutation.isError || createPersonMutation.isError ? 'border-red-200 bg-red-50 text-[#dc2626]' : 'border-[#bbf7d0] bg-[#f0faf4] text-[#166534]'}`}
          >
            {moveMessage}
          </div>
        )}
        {visibleDioceses.length === 0 && !isLeader ? (
          <div className="py-4">
            <p className="text-muted text-[14px]">Noch kein Bistum eingetragen.</p>
            {appUser?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowCreateDiocese(true)}
                className="mt-3 rounded-pill bg-primary px-4 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-deep"
              >
                Erstes Bistum anlegen
              </button>
            )}
          </div>
        ) : (
          <OrganizationTree
            users={organizationUsers}
            groups={visibleGroups}
            dioceses={visibleDioceses}
            rootLabel={ownDiocese?.name}
            showEventRoot={!isDioceseScoped}
            showMiniteam={!isLeader}
            canEdit={appUser?.role === 'admin' || appUser?.role === 'miniteam'}
            canSetPrimaryLeader={appUser?.role === 'admin' || appUser?.role === 'miniteam' || isLeader}
            canManageLeaders={appUser?.role === 'admin' || appUser?.role === 'miniteam'}
            canCreateGroups={appUser?.role === 'admin' || appUser?.role === 'miniteam'}
            canCreateDioceses={appUser?.role === 'admin'}
            isMoving={moveMutation.isPending || primaryLeaderMutation.isPending || leaderRoleMutation.isPending || createGroupMutation.isPending || createDioceseMutation.isPending || createPersonMutation.isPending}
            onMove={move => {
              setMoveMessage(null)
              moveMutation.mutate(move)
            }}
            onSetPrimaryLeader={(groupId, leaderId) => {
              setMoveMessage(null)
              primaryLeaderMutation.mutate({ groupId, leaderId })
            }}
            onToggleLeader={(groupId, userId, assign) => {
              setMoveMessage(null)
              leaderRoleMutation.mutate({ groupId, userId, assign })
            }}
            onCreateGroup={dioceseId => {
              setMoveMessage(null)
              setNewGroupName('')
              setNewGroupDioceseId(dioceseId)
            }}
            onCreatePerson={dioceseId => {
              setMoveMessage(null)
              setNewPersonName('')
              setNewPersonPhone('')
              setNewPersonDioceseId(dioceseId)
            }}
            onCreateDiocese={() => {
              setMoveMessage(null)
              setNewDioceseName('')
              setShowCreateDiocese(true)
            }}
            onSelectPerson={setSelectedPersonId}
          />
        )}
      </section>

      {(showDioceseList || visibleGroups.length > 0) && (
        <div className={`grid items-start gap-4 sm:gap-6 ${showDioceseList && visibleGroups.length > 0 ? 'xl:grid-cols-3' : ''}`}>
          {showDioceseList && (
            <section className="rounded-2xl border border-hairline bg-surface p-5 sm:p-6" aria-labelledby="dioceses-title">
              <h3 id="dioceses-title" className="text-[18px] font-semibold text-ink">
                {isMiniteam ? 'Mein Bistum' : 'Bistümer im Detail'}
              </h3>
              <p className="mt-1 text-[14px] text-muted">Personen je Bistum</p>
              <ul className="mt-4 divide-y divide-hairline">
                {dioceseStats.map(d => (
                  <li key={d.id} className="py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-ink">{d.name}</p>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {d.groups} {d.groups === 1 ? 'Gruppe' : 'Gruppen'}, {d.leaders} {d.leaders === 1 ? 'Leitung' : 'Leitende'}
                        </p>
                      </div>
                      <span className="text-[14px] font-semibold tabular-nums text-ink">{d.people}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-band" aria-hidden="true">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(d.people / largestDiocese) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {visibleGroups.length > 0 && (
            <section
              className={`overflow-hidden rounded-2xl border border-hairline bg-surface ${showDioceseList ? 'xl:col-span-2' : ''}`}
              aria-labelledby="groups-title"
            >
              <h3 id="groups-title" className="px-5 py-5 sm:px-6 text-[18px] font-semibold text-ink">Gruppen im Detail</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-[14px]">
                  <thead className="bg-band">
                    <tr>
                      <th className="px-4 py-3 sm:px-6 text-left text-[12px] font-medium text-muted">Gruppe</th>
                      <th className="hidden px-4 py-3 sm:px-6 text-left text-[12px] font-medium text-muted md:table-cell">Hauptkontakt</th>
                      <th className="px-4 py-3 sm:px-6 text-right text-[12px] font-medium text-muted">Mitglieder</th>
                      <th className="hidden px-4 py-3 sm:px-6 text-right text-[12px] font-medium text-muted sm:table-cell">Leitung</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {visibleGroups.map(g => {
                      const diocese = visibleDioceses.find(d => d.id === g.dioceseId)
                      const memberCount = usersByGroup.get(g.id) ?? 0
                      return (
                        <tr key={g.id} className="transition-colors hover:bg-canvas">
                          <td className="px-4 py-3 sm:px-6.5">
                            <div className="flex items-center gap-3">
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-band text-[12px] font-semibold text-ink" aria-hidden="true">
                                {groupInitials(g.name)}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-ink">{g.name}</p>
                                <p className="truncate text-[12px] text-muted">{diocese?.name ?? 'Kein Bistum'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 sm:px-6.5 text-body md:table-cell">
                            {g.leaderName ?? <span className="italic text-muted-soft">Keine Leitung</span>}
                          </td>
                          <td className="px-4 py-3 sm:px-6.5 text-right font-semibold tabular-nums text-ink">{memberCount}</td>
                          <td className="hidden px-4 py-3 sm:px-6.5 text-right sm:table-cell">
                            {g.leaderName ? (
                              <span className="rounded-full bg-[#f0faf4] px-2.5 py-0.5 text-[12px] font-medium text-[#166534]">Besetzt</span>
                            ) : (
                              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[12px] font-medium text-amber-800">Offen</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {selectedPerson && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4"
          role="presentation"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedPersonId(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="person-detail-title"
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-muted">Person</p>
                <h3 id="person-detail-title" className="mt-1 font-display text-[28px] text-ink">
                  {selectedPerson.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPersonId(null)}
                className="grid h-9 w-9 place-items-center rounded-lg text-[20px] text-muted hover:bg-canvas hover:text-ink"
                aria-label="Personendetails schließen"
              >
                ×
              </button>
            </div>
            <dl className="mt-5 divide-y divide-hairline text-[14px]">
              {[
                ['Rolle', selectedPerson.isAnonymous ? 'Gast · Gerät ohne Konto' : roleName[selectedPerson.role]],
                ['Gruppe', selectedPersonGroup?.name ?? (selectedPerson.role === 'miniteam' ? 'Mini-Team' : selectedPerson.role === 'malteser' ? 'Malteser' : 'Nicht zugeordnet')],
                ['Bistum', selectedPersonDiocese?.name ?? 'Nicht zugeordnet'],
                ['Matrix', selectedPerson.matrixUsername ? `@${selectedPerson.matrixUsername}` : 'Nicht hinterlegt'],
                ['Konto', selectedPerson.isAnonymous ? 'Gerät ohne Konto (anonym, kein Login)' : selectedPerson.hasAccount ? 'App-Konto vorhanden' : 'Kein App-Konto'],
                ['Status', selectedPerson.blocked ? 'Gesperrt' : 'Aktiv'],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-[110px_1fr] gap-3 py-3">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium text-ink">{value}</dd>
                </div>
              ))}
              <div className="grid grid-cols-[110px_1fr] gap-3 py-3">
                <dt className="text-muted">Telefon</dt>
                <dd className="font-medium text-ink">
                  {selectedPerson.phone ? (
                    <a href={`tel:${selectedPerson.phone}`} className="text-primary hover:underline">
                      {selectedPerson.phone}
                    </a>
                  ) : 'Nicht hinterlegt'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {newPersonDioceseId && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" role="presentation">
          <form
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
            onSubmit={event => {
              event.preventDefault()
              if (newPersonName.trim().length >= 2) {
                createPersonMutation.mutate({
                  name: newPersonName.trim(),
                  dioceseId: newPersonDioceseId,
                  phone: newPersonPhone.trim() || undefined,
                })
              }
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-muted">Person ohne Konto</p>
            <h3 className="mt-1 font-display text-[25px] text-ink">
              {visibleDioceses.find(diocese => diocese.id === newPersonDioceseId)?.name}
            </h3>
            <label className="mt-5 block text-[13px] font-medium text-body" htmlFor="new-tree-person">
              Name
            </label>
            <input
              id="new-tree-person"
              autoFocus
              value={newPersonName}
              onChange={event => setNewPersonName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-primary focus:outline-none"
              placeholder="Vor- und Nachname"
            />
            <label className="mt-4 block text-[13px] font-medium text-body" htmlFor="new-tree-person-phone">
              Telefon (optional)
            </label>
            <input
              id="new-tree-person-phone"
              type="tel"
              value={newPersonPhone}
              onChange={event => setNewPersonPhone(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-primary focus:outline-none"
              placeholder="+49 …"
            />
            {createPersonMutation.error && (
              <p role="alert" className="mt-3 text-[13px] text-[#dc2626]">
                {(createPersonMutation.error as Error).message}
              </p>
            )}
            <p className="mt-3 text-[12px] text-muted">
              Es wird kein Login erstellt. Die Person erscheint zunächst unter „Nicht zugeordnet“ und kann anschließend in eine Gruppe gezogen werden.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setNewPersonDioceseId(null)} className="px-4 py-2 text-[13px] text-muted hover:text-ink">
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={newPersonName.trim().length < 2 || createPersonMutation.isPending}
                className="rounded-pill bg-primary px-5 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-deep disabled:opacity-40"
              >
                {createPersonMutation.isPending ? 'Wird angelegt…' : 'Person anlegen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {newGroupDioceseId && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" role="presentation">
          <form
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
            onSubmit={event => {
              event.preventDefault()
              if (newGroupName.trim().length >= 2) {
                createGroupMutation.mutate({ name: newGroupName.trim(), dioceseId: newGroupDioceseId })
              }
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-muted">Neue Gruppe</p>
            <h3 className="mt-1 font-display text-[25px] text-ink">
              {visibleDioceses.find(diocese => diocese.id === newGroupDioceseId)?.name}
            </h3>
            <label className="mt-5 block text-[13px] font-medium text-body" htmlFor="new-tree-group">
              Gruppenname
            </label>
            <input
              id="new-tree-group"
              autoFocus
              value={newGroupName}
              onChange={event => setNewGroupName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-primary focus:outline-none"
              placeholder="z. B. St. Martin"
            />
            {createGroupMutation.error && (
              <p role="alert" className="mt-3 text-[13px] text-[#dc2626]">
                {(createGroupMutation.error as Error).message}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setNewGroupDioceseId(null)} className="px-4 py-2 text-[13px] text-muted hover:text-ink">
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={newGroupName.trim().length < 2 || createGroupMutation.isPending}
                className="rounded-pill bg-primary px-5 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-deep disabled:opacity-40"
              >
                {createGroupMutation.isPending ? 'Wird angelegt…' : 'Gruppe anlegen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showCreateDiocese && appUser?.role === 'admin' && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" role="presentation">
          <form
            className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-6 shadow-2xl"
            onSubmit={event => {
              event.preventDefault()
              if (newDioceseName.trim().length >= 2) createDioceseMutation.mutate(newDioceseName.trim())
            }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.8px] text-muted">Struktur erweitern</p>
            <h3 className="mt-1 font-display text-[25px] text-ink">Neues Bistum</h3>
            <label className="mt-5 block text-[13px] font-medium text-body" htmlFor="new-tree-diocese">
              Name des Bistums
            </label>
            <input
              id="new-tree-diocese"
              autoFocus
              value={newDioceseName}
              onChange={event => setNewDioceseName(event.target.value)}
              className="mt-2 w-full rounded-lg border border-hairline-strong bg-surface px-4 py-3 text-[15px] text-ink focus:border-primary focus:outline-none"
              placeholder="z. B. Bistum Trier"
            />
            {createDioceseMutation.error && (
              <p role="alert" className="mt-3 text-[13px] text-[#dc2626]">
                {(createDioceseMutation.error as Error).message}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreateDiocese(false)} className="px-4 py-2 text-[13px] text-muted hover:text-ink">
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={newDioceseName.trim().length < 2 || !dioceseIdFromName(newDioceseName) || createDioceseMutation.isPending}
                className="rounded-pill bg-primary px-5 py-2 text-[13px] font-medium text-on-primary hover:bg-primary-deep disabled:opacity-40"
              >
                {createDioceseMutation.isPending ? 'Wird angelegt…' : 'Bistum anlegen'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
