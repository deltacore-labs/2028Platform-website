import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAllUsers, updateUserRole, updateUserGroup, updateUserDiocese, updateUserName, createUser, deleteUser, setUserBlocked, setUserContactVisibility, resetUserPassword, setDioceseAdmin } from '../api/users'
import { fetchGroups } from '../api/groups'
import { fetchDioceses } from '../api/dioceses'
import { fetchTags, createTag, assignTagsToUser, bulkUpdateUserTags, describeTagError, type BulkTagResult } from '../api/tags'
import { useAuth } from '../context/AuthContext'
import { authMethodLabel, availableAuthMethods, getAuthMethod, matchesAuthMethod } from '../lib/authMethod'
import type { AppUser, AuthMethod, UserRole, Tag } from '../types'
import { isGroupTag, isRoleTag, isSystemTag, filterUsersByTags } from '../lib/tagFilter'
import { countUsersPerTag, matchesUserSearch } from '../lib/tagStats'

const roleLabel: Record<UserRole, string> = {
  participant: 'Teilnehmer/in',
  leader: 'Leiter/in',
  miniteam: 'Miniteam',
  malteser: 'Malteser',
  admin: 'Admin',
}

const roleBadge: Record<UserRole, string> = {
  participant: 'bg-surface-strong text-ink-warm',
  leader: 'bg-[#f0faf4] text-[#16a34a]',
  miniteam: 'bg-band-lavender text-primary',
  malteser: 'bg-red-50 text-red-700',
  admin: 'bg-canvas-deep text-white',
}

const NO_DIOCESE = '__none__'

interface TagEditModalProps {
  user: AppUser
  allTags: Tag[]
  onSave: (tagIds: string[]) => void
  onClose: () => void
  onCreateTag: (name: string) => void
}

function TagEditModal({ user, allTags, onSave, onClose, onCreateTag }: TagEditModalProps) {
  const [localTagIds, setLocalTagIds] = useState<string[]>(
    () => user.tags?.map(t => t.id) ?? [],
  )
  const [newTagName, setNewTagName] = useState('')

  const systemTagIds = new Set(allTags.filter(isSystemTag).map(t => t.id))

  function toggleTag(id: string) {
    if (systemTagIds.has(id)) return
    setLocalTagIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    )
  }

  function handleCreateTag() {
    const trimmed = newTagName.trim()
    if (trimmed.length < 1) return
    onCreateTag(trimmed)
    setNewTagName('')
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-surface rounded-2xl p-6 w-full max-w-sm">
        <h3 className="font-display text-[18px] text-ink mb-1" style={{ fontWeight: 500 }}>
          Tags bearbeiten
        </h3>
        <p className="text-muted text-[13px] mb-4">{user.name}</p>

        <div className="flex flex-wrap gap-2 mb-4 min-h-[40px]">
          {allTags.length === 0 && (
            <p className="text-muted-soft text-[13px] italic">Noch keine Tags vorhanden.</p>
          )}
          {allTags.map(tag => {
            const selected = localTagIds.includes(tag.id)
            const locked = isSystemTag(tag)
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                disabled={locked}
                aria-pressed={selected}
                title={locked ? 'Wird automatisch über die Gruppe vergeben' : undefined}
                className={`rounded-full text-[12px] font-medium px-3 py-1 transition-colors border ${
                  locked
                    ? `cursor-not-allowed ${selected ? 'bg-slate-600 text-white border-slate-600' : 'bg-slate-100 text-slate-400 border-slate-200'}`
                    : selected
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-blue-50 text-blue-700 border-blue-100 hover:border-blue-300'
                }`}
              >
                {tag.name}
              </button>
            )
          })}
        </div>

        <div className="flex gap-2 mb-5">
          <input
            type="text"
            placeholder="Neuer Tag…"
            value={newTagName}
            onChange={e => setNewTagName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleCreateTag() }}
            className="flex-1 bg-surface text-ink rounded-lg px-3 py-2 border border-hairline-strong text-[13px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft"
          />
          <button
            onClick={handleCreateTag}
            disabled={newTagName.trim().length < 1}
            className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[13px] font-medium px-3 py-2 rounded-lg transition-colors"
          >
            Anlegen
          </button>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="text-[14px] text-muted hover:text-ink px-4 py-2 rounded-lg border border-hairline-strong hover:border-ink transition-colors"
          >
            Abbrechen
          </button>
          <button
            onClick={() => onSave(localTagIds.filter(id => !systemTagIds.has(id)))}
            className="bg-primary hover:bg-primary-deep text-on-primary text-[14px] font-medium px-4 py-2 rounded-lg transition-colors"
          >
            Speichern
          </button>
        </div>
      </div>
    </div>
  )
}

interface BulkTagModalProps {
  mode: 'add' | 'remove'
  users: AppUser[]
  allTags: Tag[]
  pending: boolean
  onConfirm: (tagIds: string[]) => void
  onClose: () => void
}

function BulkTagModal({ mode, users, allTags, pending, onConfirm, onClose }: BulkTagModalProps) {
  const [chosen, setChosen] = useState<string[]>([])
  const counts = countUsersPerTag(users)
  // Gruppen-Tags werden vom System vergeben und sind hier nie wählbar.
  const candidates = allTags.filter(t => !isSystemTag(t) && (mode === 'add' || counts.has(t.id)))
  const verb = mode === 'add' ? 'hinzufügen' : 'entfernen'

  function toggle(id: string) {
    setChosen(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" role="dialog" aria-modal="true" aria-label={`Tags ${verb}`}>
      <div className="bg-surface rounded-2xl p-6 w-full max-w-sm">
        <h3 className="font-display text-[18px] text-ink mb-1" style={{ fontWeight: 500 }}>
          Tags {verb}
        </h3>
        <p className="text-muted text-[13px] mb-4">
          {users.length} {users.length === 1 ? 'Person' : 'Personen'} ausgewählt
        </p>

        <div className="flex flex-wrap gap-2 mb-4 min-h-[40px]">
          {candidates.length === 0 && (
            <p className="text-muted-soft text-[13px] italic">
              {mode === 'add'
                ? 'Noch keine Tags vorhanden. Tags lassen sich unter „Tags“ anlegen.'
                : 'Die ausgewählten Personen haben keine entfernbaren Tags.'}
            </p>
          )}
          {candidates.map(tag => {
            const selected = chosen.includes(tag.id)
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggle(tag.id)}
                aria-pressed={selected}
                className={`rounded-full text-[12px] font-medium px-3 py-1 transition-colors border ${
                  selected
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-blue-50 text-blue-700 border-blue-100 hover:border-blue-300'
                }`}
              >
                {tag.name}
                {mode === 'remove' && <span className="ml-1 opacity-70">({counts.get(tag.id)})</span>}
              </button>
            )
          })}
        </div>

        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="text-[14px] text-muted hover:text-ink px-4 py-2 rounded-lg border border-hairline-strong hover:border-ink transition-colors"
          >
            Abbrechen
          </button>
          <button
            onClick={() => onConfirm(chosen)}
            disabled={chosen.length === 0 || pending}
            className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[14px] font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {pending ? 'Wird gespeichert…' : mode === 'add' ? 'Hinzufügen' : 'Entfernen'}
          </button>
        </div>
      </div>
    </div>
  )
}

function suggestMatrixUsername(email: string, name: string): string {
  const source = email.split('@')[0] || name
  return source
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._=-]+/g, '-')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .slice(0, 64)
}

export function UsersPage() {
  const queryClient = useQueryClient()
  const { appUser } = useAuth()
  const isAdmin = appUser?.role === 'admin'
  const canManageTags = appUser?.role === 'miniteam' || appUser?.role === 'admin'

  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('leader')
  const [matrixUsername, setMatrixUsername] = useState('')
  const [matrixUsernameTouched, setMatrixUsernameTouched] = useState(false)
  const [createResult, setCreateResult] = useState<{
    name: string
    email: string
    tempPassword: string
    matrix: null | { created: boolean; userId?: string; username: string; tempPassword?: string; error?: string | null }
  } | null>(null)

  const [search, setSearch] = useState('')
  const [filterRole, setFilterRole] = useState<UserRole | ''>('')
  const [filterDiocese, setFilterDiocese] = useState('')
  const [filterGroup, setFilterGroup] = useState('')
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [filterAuthMethod, setFilterAuthMethod] = useState<AuthMethod | ''>('')

  const [editingNameUid, setEditingNameUid] = useState<string | null>(null)
  const [editingNameValue, setEditingNameValue] = useState('')

  const [editingRoleUid, setEditingRoleUid] = useState<string | null>(null)
  const [editingGroupUid, setEditingGroupUid] = useState<string | null>(null)
  const [editingDioceseUid, setEditingDioceseUid] = useState<string | null>(null)

  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null)
  const [resetSuccessUid, setResetSuccessUid] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [editingTagsUid, setEditingTagsUid] = useState<string | null>(null)
  const [selectedUids, setSelectedUids] = useState<string[]>([])
  const [bulkMode, setBulkMode] = useState<'add' | 'remove' | null>(null)
  const [bulkResult, setBulkResult] = useState<{ mode: 'add' | 'remove'; result: BulkTagResult } | null>(null)

  const { data: users = [] as AppUser[], isLoading, error } = useQuery<AppUser[]>({
    queryKey: ['users'],
    queryFn: fetchAllUsers,
  })

  const { data: groups = [] } = useQuery({
    queryKey: ['groups'],
    queryFn: fetchGroups,
  })

  const { data: dioceses = [] } = useQuery({
    queryKey: ['dioceses'],
    queryFn: fetchDioceses,
    enabled: isAdmin,
  })

  const { data: allTags = [] } = useQuery({
    queryKey: ['tags'],
    queryFn: fetchTags,
  })

  const assignTagsMutation = useMutation({
    mutationFn: ({ uid, tagIds }: { uid: string; tagIds: string[] }) =>
      assignTagsToUser(uid, tagIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
    onError: (err: unknown) => setActionError(`Tags konnten nicht gespeichert werden: ${describeTagError(err, 'create')}`),
  })

  const bulkMutation = useMutation({
    mutationFn: ({ users: targets, mode, tagIds }: { users: AppUser[]; mode: 'add' | 'remove'; tagIds: string[] }) =>
      bulkUpdateUserTags(targets, mode === 'add' ? { add: tagIds, remove: [] } : { add: [], remove: tagIds }),
    onSuccess: (result, { mode, users: targets }) => {
      setBulkMode(null)
      setBulkResult({ mode, result })
      const failedUids = new Set(result.failed.map(f => f.uid))
      // Fehlgeschlagene bleiben ausgewählt, damit die Aktion wiederholt werden kann.
      setSelectedUids(targets.map(u => u.uid).filter(uid => failedUids.has(uid)))
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (err: unknown) => {
      setBulkMode(null)
      setActionError(`Sammelaktion fehlgeschlagen: ${describeTagError(err, 'create')}`)
    },
  })

  const createTagMutation = useMutation({
    mutationFn: (name: string) => createTag(name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tags'] }),
    onError: (err: unknown) => setActionError(`Tag konnte nicht angelegt werden: ${describeTagError(err, 'create')}`),
  })

  const nameMutation = useMutation({
    mutationFn: ({ uid, name }: { uid: string; name: string }) => updateUserName(uid, name),
    onMutate: async ({ uid, name }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, name } : user),
      )
      setEditingNameUid(null)
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const roleMutation = useMutation({
    mutationFn: ({ uid, role }: { uid: string; role: UserRole }) => updateUserRole(uid, role),
    onMutate: async ({ uid, role }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, role } : user),
      )
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const groupMutation = useMutation({
    mutationFn: ({ uid, groupId }: { uid: string; groupId: string | null }) =>
      updateUserGroup(uid, groupId),
    onMutate: async ({ uid, groupId }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, groupId } : user),
      )
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const dioceseMutation = useMutation({
    mutationFn: ({ uid, dioceseId }: { uid: string; dioceseId: string | null }) =>
      updateUserDiocese(uid, dioceseId),
    onMutate: async ({ uid, dioceseId }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, dioceseId } : user),
      )
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const createMutation = useMutation({
    mutationFn: ({ name, email, role, matrixUsername }: { name: string; email: string; role: UserRole; matrixUsername?: string }) =>
      createUser(name, email, role, matrixUsername),
    onMutate: async variables => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      const optimisticUid = `optimistic-${Date.now()}`
      const optimisticUser: AppUser = {
        uid: optimisticUid,
        name: variables.name,
        role: variables.role,
        groupId: null,
        phone: null,
        dioceseId: variables.role === 'admin' ? null : appUser?.dioceseId ?? null,
        matrixUserId: null,
        matrixUsername: variables.matrixUsername ?? null,
        hasAccount: true,
        isAnonymous: false,
        fcmToken: null,
        mustChangePassword: 1,
        blocked: 0,
        showInContacts: false,
        lastSeenAt: null,
        createdAt: '',
        updatedAt: '',
      }
      queryClient.setQueryData<AppUser[]>(['users'], current => [...(current ?? []), optimisticUser])
      setNewName('')
      setNewEmail('')
      setNewRole('leader')
      setMatrixUsername('')
      setMatrixUsernameTouched(false)
      return { previous, optimisticUid }
    },
    onSuccess: (data, variables, context) => {
      queryClient.setQueryData<AppUser[]>(['users'], current => current?.map(user =>
        user.uid === context.optimisticUid
          ? {
              ...user,
              uid: data.uid,
              matrixUserId: data.matrix?.user_id ?? null,
              matrixUsername: data.matrix?.username ?? user.matrixUsername,
            }
          : user,
      ))
      setCreateResult({
        name: variables.name,
        email: variables.email,
        tempPassword: data.temp_password,
        matrix: data.matrix ? {
          created: data.matrix.created,
          userId: data.matrix.user_id,
          username: data.matrix.username,
          tempPassword: data.matrix.temp_password,
          error: data.matrix.error,
        } : null,
      })
    },
    onError: (err: Error, variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setNewName(variables.name)
      setNewEmail(variables.email)
      setNewRole(variables.role)
      setMatrixUsername(variables.matrixUsername ?? '')
      setMatrixUsernameTouched(!!variables.matrixUsername)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (uid: string) => deleteUser(uid),
    onMutate: async uid => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current => current?.filter(user => user.uid !== uid))
      setConfirmDeleteUid(null)
      return { previous }
    },
    onError: (err: Error, _uid, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const dioceseAdminMutation = useMutation({
    mutationFn: ({ uid, isDioceseAdmin }: { uid: string; isDioceseAdmin: boolean }) => setDioceseAdmin(uid, isDioceseAdmin),
    onError: (err: Error) => setActionError(err.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const blockMutation = useMutation({
    mutationFn: ({ uid, blocked }: { uid: string; blocked: boolean }) => setUserBlocked(uid, blocked),
    onMutate: async ({ uid, blocked }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, blocked: blocked ? 1 : 0 } : user),
      )
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const contactVisibilityMutation = useMutation({
    mutationFn: ({ uid, visible }: { uid: string; visible: boolean }) =>
      setUserContactVisibility(uid, visible),
    onMutate: async ({ uid, visible }) => {
      await queryClient.cancelQueries({ queryKey: ['users'] })
      const previous = queryClient.getQueryData<AppUser[]>(['users'])
      queryClient.setQueryData<AppUser[]>(['users'], current =>
        current?.map(user => user.uid === uid ? { ...user, showInContacts: visible } : user),
      )
      return { previous }
    },
    onError: (err: Error, _variables, context) => {
      queryClient.setQueryData(['users'], context?.previous)
      setActionError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const resetPasswordMutation = useMutation({
    mutationFn: (uid: string) => resetUserPassword(uid),
    onMutate: (uid) => {
      setResetSuccessUid(uid)
      setActionError(null)
      return { previous: resetSuccessUid }
    },
    onSuccess: () => setTimeout(() => setResetSuccessUid(null), 3000),
    onError: (err: Error, _uid, context) => {
      setResetSuccessUid(context?.previous ?? null)
      setActionError(err.message)
    },
  })

  const groupName = (id: string | null) => groups.find(g => g.id === id)?.name ?? '—'
  const dioceseName = (id: string | null) => {
    if (!id) return '—'
    return dioceses.find(d => d.id === id)?.name ?? id
  }

  const baseFiltered = users.filter(u => {
    if (!matchesUserSearch(u, search)) return false
    if (filterRole && u.role !== filterRole) return false
    if (filterDiocese === NO_DIOCESE && u.dioceseId !== null) return false
    if (filterDiocese && filterDiocese !== NO_DIOCESE && u.dioceseId !== filterDiocese) return false
    if (filterGroup && u.groupId !== filterGroup) return false
    if (!matchesAuthMethod(u, filterAuthMethod)) return false
    return true
  })
  const filtered = filterUsersByTags(baseFiltered, selectedTagIds)
  // Die Ankündigung richtet sich nur nach den Tags, nicht nach Suche/Rollenfilter.
  const tagRecipientCount = filterUsersByTags(users, selectedTagIds).length

  const hasActiveFilter = search || filterRole || filterDiocese || filterGroup || filterAuthMethod || selectedTagIds.length > 0
  const groupTags = allTags.filter(isGroupTag)
  const roleTags = allTags.filter(isRoleTag)
  const manualTags = allTags.filter(t => !isSystemTag(t))

  function toggleSelectedTag(id: string) {
    setSelectedTagIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  const selectedSet = new Set(selectedUids)
  // Sammelaktionen wirken nur auf sichtbare (gefilterte) Personen.
  const selectedUsers = filtered.filter(u => selectedSet.has(u.uid))
  const allFilteredSelected = filtered.length > 0 && selectedUsers.length === filtered.length

  function toggleUser(uid: string) {
    setBulkResult(null)
    setSelectedUids(prev => (prev.includes(uid) ? prev.filter(x => x !== uid) : [...prev, uid]))
  }

  function toggleAllFiltered() {
    setBulkResult(null)
    setSelectedUids(allFilteredSelected ? [] : filtered.map(u => u.uid))
  }

  function renderFilterChip(tag: Tag) {
    const active = selectedTagIds.includes(tag.id)
    const group = isSystemTag(tag)
    return (
      <button
        key={tag.id}
        type="button"
        aria-pressed={active}
        onClick={() => toggleSelectedTag(tag.id)}
        className={`rounded-full text-[12px] font-medium px-3 py-1 transition-colors border ${
          group
            ? active
              ? 'bg-slate-600 text-white border-slate-600'
              : 'bg-slate-100 text-slate-700 border-slate-200 hover:border-slate-400'
            : active
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-blue-50 text-blue-700 border-blue-100 hover:border-blue-300'
        }`}
      >
        {tag.name}
      </button>
    )
  }

  function startEditName(uid: string, currentName: string) {
    setEditingNameUid(uid)
    setEditingNameValue(currentName)
  }

  function commitNameEdit(uid: string) {
    const trimmed = editingNameValue.trim()
    if (trimmed.length >= 2) {
      nameMutation.mutate({ uid, name: trimmed })
    }
  }

  const inputClass = "bg-surface text-ink rounded-lg px-3 py-2.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors placeholder:text-muted-soft"

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      {/* Header */}
      <div className="mb-8">
        <h2 className="font-display text-[32px] text-ink" style={{ fontWeight: 500 }}>
          Nutzerverwaltung
        </h2>
        <p className="text-muted text-[13px] mt-0.5 tracking-[0.16px]">
          {hasActiveFilter ? `${filtered.length} von ${users.length} Nutzenden` : `${users.length} Nutzende`}
        </p>
      </div>

      {/* Create user card */}
      <div className="bg-surface border border-hairline rounded-xl p-6 mb-6 ">
        <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-1">
          Neues Konto
        </p>
        <p className="text-muted text-[13px] mb-4">
          Das Konto erhält ein temporäres Passwort, das beim ersten Login geändert werden muss.
        </p>

        {createResult && (
          <div className={`border rounded-xl p-4 mb-4 ${createResult.matrix && !createResult.matrix.created ? 'bg-amber-50 border-amber-200' : 'bg-[#f0faf4] border-[#bbf7d0]'}`}>
            <p className={`font-medium text-[14px] mb-1 ${createResult.matrix && !createResult.matrix.created ? 'text-amber-800' : 'text-[#16a34a]'}`}>
              Konto für {createResult.name} erstellt
            </p>
            <p className="text-body text-[13px]">
              App-Login: <span className="font-medium">{createResult.email}</span><br />
              App-Passwort:{' '}
              <span className="font-mono font-bold">{createResult.tempPassword}</span>
            </p>
            {createResult.matrix?.created && (
              <p className="text-body text-[13px] mt-3 pt-3 border-t border-green-200">
                Matrix-ID: <span className="font-mono font-medium">{createResult.matrix.userId}</span><br />
                Matrix-Login: <span className="font-mono font-medium">{createResult.matrix.username}</span><br />
                Matrix-Passwort: <span className="font-mono font-bold">{createResult.matrix.tempPassword}</span>
              </p>
            )}
            {createResult.matrix && !createResult.matrix.created && (
              <p className="text-amber-800 text-[13px] mt-3 pt-3 border-t border-amber-200">
                Das App-Konto wurde erstellt, das Matrix-Konto „{createResult.matrix.username}“ jedoch nicht: {createResult.matrix.error ?? 'Unbekannter Fehler'}
              </p>
            )}
            <button
              onClick={() => setCreateResult(null)}
              className="mt-2 text-[13px] text-[#16a34a] hover:underline underline-offset-2"
            >
              Schließen
            </button>
          </div>
        )}

        {createMutation.error && (
          <div className="bg-red-50 border border-red-100 rounded-lg p-3 mb-4 text-[#dc2626] text-[13px] font-mono">
            {(createMutation.error as Error).message}
          </div>
        )}

        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[12px] font-medium text-muted mb-1.5 tracking-[0.4px] uppercase">Name</label>
            <input
              type="text"
              placeholder="Vor- und Nachname"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className={`w-full ${inputClass}`}
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-[12px] font-medium text-muted mb-1.5 tracking-[0.4px] uppercase">E-Mail</label>
            <input
              type="email"
              placeholder="name@bistum.de"
              value={newEmail}
              onChange={e => {
                setNewEmail(e.target.value)
                if (!matrixUsernameTouched) setMatrixUsername(suggestMatrixUsername(e.target.value, newName))
              }}
              className={`w-full ${inputClass}`}
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-muted mb-1.5 tracking-[0.4px] uppercase">Rolle</label>
            <select
              value={newRole}
              onChange={e => {
                const role = e.target.value as UserRole
                setNewRole(role)
                if (role === 'miniteam' && !matrixUsernameTouched) {
                  setMatrixUsername(suggestMatrixUsername(newEmail, newName))
                }
              }}
              className={`bg-surface ${inputClass}`}
            >
              <option value="leader">Leiter/in</option>
              <option value="participant">Teilnehmer/in</option>
              <option value="miniteam">Miniteam</option>
              <option value="malteser">Malteser</option>
              {isAdmin && <option value="admin">Admin</option>}
            </select>
          </div>
          {newRole === 'miniteam' && (
            <div className="w-full basis-full rounded-xl border border-hairline bg-canvas-soft p-4">
              <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                <div className="flex-1">
                  <label className="block text-[12px] font-medium text-muted mb-1.5 tracking-[0.4px] uppercase">
                    Matrix-Nutzername
                  </label>
                  <div className="flex items-center">
                    <span className="px-3 py-2.5 border border-r-0 border-hairline-strong rounded-l-lg bg-canvas text-muted text-[14px]">@</span>
                    <input
                      type="text"
                      value={matrixUsername}
                      onChange={e => { setMatrixUsername(e.target.value.toLowerCase()); setMatrixUsernameTouched(true) }}
                      className={`w-full rounded-l-none ${inputClass}`}
                      placeholder="vorname.nachname"
                      pattern="[-a-z0-9._=]{3,64}"
                    />
                    <span className="hidden sm:block px-3 py-2.5 border border-l-0 border-hairline-strong rounded-r-lg bg-canvas text-muted text-[14px]">:matrix.deltacorelabs.de</span>
                  </div>
                </div>
                <p className="text-[12px] leading-5 text-muted sm:max-w-[230px]">
                  Das Matrix-Konto wird automatisch mit derselben E-Mail und einem eigenen temporären Passwort angelegt.
                </p>
              </div>
            </div>
          )}
          <button
            onClick={() => createMutation.mutate({
              name: newName.trim(),
              email: newEmail.trim(),
              role: newRole,
              matrixUsername: newRole === 'miniteam' ? matrixUsername : undefined,
            })}
            disabled={newName.trim().length < 2 || !newEmail.includes('@') || (newRole === 'miniteam' && !/^[-a-z0-9._=]{3,64}$/.test(matrixUsername)) || createMutation.isPending}
            className="bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary text-[15px] font-medium px-5 py-2.5 rounded-pill transition-colors"
          >
            {createMutation.isPending ? 'Anlegen…' : 'Anlegen'}
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex gap-3 flex-wrap mb-4">
        <input
          type="text"
          placeholder="Name oder Tag suchen…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={`flex-1 min-w-[160px] ${inputClass}`}
        />
        <select
          value={filterRole}
          onChange={e => setFilterRole(e.target.value as UserRole | '')}
          className={`bg-surface ${inputClass}`}
        >
          <option value="">Alle Rollen</option>
          <option value="participant">Teilnehmer/in</option>
          <option value="leader">Leiter/in</option>
          <option value="miniteam">Miniteam</option>
          <option value="malteser">Malteser</option>
          <option value="admin">Admin</option>
        </select>
        {isAdmin && (
          <select
            value={filterDiocese}
            onChange={e => setFilterDiocese(e.target.value)}
            className={`bg-surface ${inputClass}`}
          >
            <option value="">Alle Bistümer</option>
            <option value={NO_DIOCESE}>Kein Bistum</option>
            {dioceses.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        )}
        <select
          value={filterGroup}
          onChange={e => setFilterGroup(e.target.value)}
          className={`bg-surface ${inputClass}`}
        >
          <option value="">Alle Gruppen</option>
          {groups.map(g => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <select
          value={filterAuthMethod}
          onChange={e => setFilterAuthMethod(e.target.value as AuthMethod | '')}
          className={`bg-surface ${inputClass}`}
        >
          <option value="">Alle Anmeldemethoden</option>
          {availableAuthMethods(users).map(m => (
            <option key={m} value={m}>{authMethodLabel(m)}</option>
          ))}
        </select>
        {hasActiveFilter && (
          <button
            onClick={() => { setSearch(''); setFilterRole(''); setFilterDiocese(''); setFilterGroup(''); setFilterAuthMethod(''); setSelectedTagIds([]) }}
            className="text-[13px] text-muted hover:text-ink transition-colors px-3 py-2.5 rounded-lg border border-hairline-strong hover:bg-canvas"
          >
            Zurücksetzen
          </button>
        )}
      </div>

      {allTags.length > 0 && (
        <div className="mb-4 rounded-xl border border-hairline bg-surface px-4 py-3">
          {canManageTags && (
            <Link to="/admin/tags" className="float-right text-[12px] text-muted hover:text-ink underline">
              Tags verwalten
            </Link>
          )}
          <p className="text-[11px] font-semibold tracking-[0.8px] uppercase text-muted mb-2">
            Nach Tags filtern
            <span className="ml-2 normal-case font-normal tracking-normal text-muted-soft">
              Personen mit mindestens einem der Tags
            </span>
          </p>
          <div className="max-h-32 overflow-y-auto space-y-2">
            {manualTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted w-14 shrink-0">Tags</span>
                {manualTags.map(renderFilterChip)}
              </div>
            )}
            {groupTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted w-14 shrink-0">Gruppen</span>
                {groupTags.map(renderFilterChip)}
              </div>
            )}
            {roleTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-muted w-14 shrink-0">Rollen</span>
                {roleTags.map(renderFilterChip)}
              </div>
            )}
          </div>
          {selectedTagIds.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Link
                to={`/announcements?tags=${selectedTagIds.map(encodeURIComponent).join(',')}`}
                className="px-3 py-1.5 rounded-lg bg-ink text-canvas text-[12px] font-medium hover:opacity-90 transition-opacity"
              >
                Nachricht an {tagRecipientCount} {tagRecipientCount === 1 ? 'Person' : 'Personen'} senden
              </Link>
              <button
                type="button"
                onClick={() => setSelectedTagIds([])}
                className="text-[12px] text-muted hover:text-ink transition-colors underline"
              >
                Tag-Auswahl zurücksetzen
              </button>
            </div>
          )}
        </div>
      )}

      {isLoading && <p className="text-muted text-[15px]">Lade…</p>}

      {error && (
        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-4 text-[#dc2626] text-[13px] font-mono">
          Fehler: {(error as Error).message}
        </div>
      )}

      {bulkResult && (
        <div
          role="status"
          className={`rounded-xl border p-3 mb-4 text-[13px] flex items-start justify-between gap-3 ${
            bulkResult.result.failed.length > 0 ? 'bg-red-50 border-red-100 text-[#dc2626]' : 'bg-green-50 border-green-100 text-green-800'
          }`}
        >
          <p>
            {bulkResult.result.updated} {bulkResult.result.updated === 1 ? 'Person' : 'Personen'}{' '}
            {bulkResult.mode === 'add' ? 'getaggt' : 'bereinigt'}
            {bulkResult.result.unchanged > 0 && `, ${bulkResult.result.unchanged} unverändert`}
            {bulkResult.result.failed.length > 0 &&
              `, ${bulkResult.result.failed.length} fehlgeschlagen (${[...new Set(bulkResult.result.failed.map(f => f.error))].join('; ')})`}
            .
          </p>
          <button onClick={() => setBulkResult(null)} aria-label="Meldung schließen" className="opacity-70 hover:opacity-100">✕</button>
        </div>
      )}

      {canManageTags && selectedUsers.length > 0 && (
        <div className="mb-4 rounded-xl border border-hairline bg-surface px-4 py-3 flex items-center gap-3 flex-wrap">
          <p className="text-[13px] text-ink font-medium">
            {selectedUsers.length} {selectedUsers.length === 1 ? 'Person' : 'Personen'} ausgewählt
          </p>
          <button
            onClick={() => setBulkMode('add')}
            className="text-[13px] bg-primary hover:bg-primary-deep text-on-primary px-3 py-1.5 rounded-pill transition-colors font-medium"
          >
            Tags hinzufügen
          </button>
          <button
            onClick={() => setBulkMode('remove')}
            className="text-[13px] text-ink border border-hairline-strong hover:border-ink px-3 py-1.5 rounded-pill transition-colors"
          >
            Tags entfernen
          </button>
          <button
            onClick={() => setSelectedUids([])}
            className="text-[13px] text-muted hover:text-ink transition-colors px-2 py-1.5"
          >
            Auswahl aufheben
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-hairline">
        <div className="bg-surface min-w-[760px]">
          <table className="w-full text-[14px]">
          <thead>
            <tr className="border-b border-hairline">
              {canManageTags && (
                <th className="w-10 pl-5 py-3">
                  <input
                    type="checkbox"
                    aria-label="Alle angezeigten Personen auswählen"
                    checked={allFilteredSelected}
                    onChange={toggleAllFiltered}
                    disabled={filtered.length === 0}
                    className="rounded"
                  />
                </th>
              )}
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Name</th>
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Anmeldung</th>
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Rolle</th>
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Gruppe</th>
              {isAdmin && (
                <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Bistum</th>
              )}
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Kontakte</th>
              <th className="text-left px-4 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Tags</th>
              <th className="text-left px-5 py-3 text-[11px] font-semibold tracking-[0.8px] uppercase text-muted">Aktionen</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {filtered.map(u => (
              <tr key={u.uid} className={`hover:bg-canvas-soft transition-colors ${selectedSet.has(u.uid) ? 'bg-canvas-soft' : ''}`}>
                {canManageTags && (
                  <td className="w-10 pl-5 py-3.5">
                    <input
                      type="checkbox"
                      aria-label={`${u.name} auswählen`}
                      checked={selectedSet.has(u.uid)}
                      onChange={() => toggleUser(u.uid)}
                      className="rounded"
                    />
                  </td>
                )}
                {/* Name cell — inline editing */}
                <td className="px-5 py-3.5">
                  {editingNameUid === u.uid ? (
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        value={editingNameValue}
                        onChange={e => setEditingNameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitNameEdit(u.uid)
                          if (e.key === 'Escape') setEditingNameUid(null)
                        }}
                        className="bg-canvas text-ink rounded-lg px-2.5 py-1.5 border border-hairline-strong text-[14px] focus:outline-none focus:border-primary transition-colors w-40"
                      />
                      <button
                        onClick={() => commitNameEdit(u.uid)}
                        disabled={editingNameValue.trim().length < 2 || nameMutation.isPending}
                        className="text-[12px] bg-primary hover:bg-primary-deep disabled:opacity-40 text-on-primary px-2.5 py-1 rounded-pill transition-colors font-medium"
                      >
                        {nameMutation.isPending ? '…' : 'OK'}
                      </button>
                      <button
                        onClick={() => setEditingNameUid(null)}
                        className="text-[12px] text-muted hover:text-ink transition-colors px-1.5 py-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 group">
                      <div>
                        <p className="text-ink font-medium">{u.name}</p>
                        {u.phone && <p className="text-muted text-[12px] mt-0.5">{u.phone}</p>}
                        {u.isAnonymous && (
                          <span className="inline-block text-[10px] font-semibold tracking-[0.6px] uppercase bg-canvas text-muted border border-hairline-strong rounded-pill px-2 py-0.5 mt-1">
                            Gerät ohne Konto
                          </span>
                        )}
                        {u.blocked === 1 && (
                          <span className="inline-block text-[10px] font-semibold tracking-[0.6px] uppercase bg-red-50 text-red-600 border border-red-100 rounded-pill px-2 py-0.5 mt-1">
                            Gesperrt
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => startEditName(u.uid, u.name)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] text-muted hover:text-ink px-1.5 py-0.5 rounded hover:bg-canvas"
                        title="Name bearbeiten"
                      >
                        ✎
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-5 py-3.5 text-[13px] text-ink-warm">{authMethodLabel(getAuthMethod(u))}</td>
                <td className="px-5 py-3.5">
                  {u.isAnonymous ? (
                    <span className="text-muted-soft italic text-[13px]">Gast (kein Login)</span>
                  ) : editingRoleUid === u.uid ? (
                    <div className="flex items-center gap-2">
                      <select
                        autoFocus
                        value={u.role}
                        onChange={e => {
                          roleMutation.mutate({ uid: u.uid, role: e.target.value as UserRole })
                          setEditingRoleUid(null)
                        }}
                        onBlur={() => setEditingRoleUid(null)}
                        className="bg-canvas text-ink rounded-lg px-2.5 py-1.5 border border-hairline-strong text-[13px] focus:outline-none focus:border-primary transition-colors"
                      >
                        <option value="participant">Teilnehmer/in</option>
                        <option value="leader">Leiter/in</option>
                        <option value="miniteam">Miniteam</option>
                        <option value="malteser">Malteser</option>
                        {isAdmin && <option value="admin">Admin</option>}
                      </select>
                      <button
                        onClick={() => setEditingRoleUid(null)}
                        className="text-[12px] text-muted hover:text-ink transition-colors px-1.5 py-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 group">
                      <span className={`px-2.5 py-0.5 rounded-pill text-[11px] font-semibold tracking-[0.6px] uppercase ${roleBadge[u.role]}`}>
                        {roleLabel[u.role]}
                      </span>
                      {u.isDioceseAdmin && (
                        <span className="px-2 py-0.5 rounded-pill border border-primary text-[11px] font-semibold text-primary">Bistums-Admin</span>
                      )}
                      <button
                        onClick={() => setEditingRoleUid(u.uid)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] text-muted hover:text-ink px-1.5 py-0.5 rounded hover:bg-canvas"
                        title="Rolle bearbeiten"
                      >
                        ✎
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  {u.role === 'admin' ? (
                    <span className="text-muted-soft italic text-[13px]">global</span>
                  ) : editingGroupUid === u.uid ? (
                    <div className="flex items-center gap-2">
                      <select
                        autoFocus
                        value={u.groupId ?? ''}
                        onChange={e => {
                          groupMutation.mutate({ uid: u.uid, groupId: e.target.value || null })
                          setEditingGroupUid(null)
                        }}
                        onBlur={() => setEditingGroupUid(null)}
                        className="bg-canvas text-ink rounded-lg px-2.5 py-1.5 border border-hairline-strong text-[13px] focus:outline-none focus:border-primary transition-colors"
                      >
                        <option value="">Keine Gruppe</option>
                        {groups.map(g => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => setEditingGroupUid(null)}
                        className="text-[12px] text-muted hover:text-ink transition-colors px-1.5 py-1"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 group">
                      <span className="text-body">
                        {u.groupId
                          ? groupName(u.groupId)
                          : <span className="text-muted-soft italic text-[13px]">keine</span>
                        }
                      </span>
                      <button
                        onClick={() => setEditingGroupUid(u.uid)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] text-muted hover:text-ink px-1.5 py-0.5 rounded hover:bg-canvas"
                        title="Gruppe bearbeiten"
                      >
                        ✎
                      </button>
                    </div>
                  )}
                </td>
                {isAdmin && (
                  <td className="px-5 py-3.5">
                    {u.role === 'admin' ? (
                      <span className="text-muted-soft italic text-[13px]">alle Bistümer</span>
                    ) : editingDioceseUid === u.uid ? (
                      <div className="flex items-center gap-2">
                        <select
                          autoFocus
                          value={u.dioceseId ?? ''}
                          onChange={e => {
                            dioceseMutation.mutate({ uid: u.uid, dioceseId: e.target.value || null })
                            setEditingDioceseUid(null)
                          }}
                          onBlur={() => setEditingDioceseUid(null)}
                          className="bg-canvas text-ink rounded-lg px-2.5 py-1.5 border border-hairline-strong text-[13px] focus:outline-none focus:border-primary transition-colors"
                        >
                          <option value="">Kein Bistum</option>
                          {dioceses.map(d => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => setEditingDioceseUid(null)}
                          className="text-[12px] text-muted hover:text-ink transition-colors px-1.5 py-1"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 group">
                        <span>
                          {u.dioceseId
                            ? dioceseName(u.dioceseId)
                            : <span className="text-muted-soft italic text-[13px]">kein Bistum</span>
                          }
                        </span>
                        <button
                          onClick={() => setEditingDioceseUid(u.uid)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] text-muted hover:text-ink px-1.5 py-0.5 rounded hover:bg-canvas"
                          title="Bistum bearbeiten"
                        >
                          ✎
                        </button>
                      </div>
                    )}
                  </td>
                )}
                <td className="px-5 py-3.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={u.showInContacts}
                    aria-label={`${u.name} in der Kontaktliste anzeigen`}
                    title={u.phone ? (u.showInContacts ? 'Aus Kontaktliste entfernen' : 'In Kontaktliste anzeigen') : 'Zuerst Telefonnummer im App-Profil hinterlegen'}
                    disabled={!u.phone || contactVisibilityMutation.isPending}
                    onClick={() => contactVisibilityMutation.mutate({ uid: u.uid, visible: !u.showInContacts })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${u.showInContacts ? 'bg-[#16a34a]' : 'bg-hairline-strong'}`}
                  >
                    <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${u.showInContacts ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </td>
                <td className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {u.tags?.map(t => (
                      <span
                        key={t.id}
                        title={isRoleTag(t) ? 'Wird automatisch über die Rolle vergeben' : isGroupTag(t) ? 'Wird automatisch über die Gruppe vergeben' : undefined}
                        className={`rounded-full text-[11px] font-medium px-2 py-0.5 ${
                          isSystemTag(t) ? 'bg-slate-100 text-slate-700' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {t.name}
                      </span>
                    ))}
                    {canManageTags && (
                      <button
                        onClick={() => setEditingTagsUid(u.uid)}
                        className="rounded-full border border-hairline-strong text-muted text-[11px] px-2 py-0.5 hover:border-ink hover:text-ink transition-colors"
                      >
                        +
                      </button>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex gap-1.5">
                    {/* Bistums-Admin ernennen: nur globaler Admin, nur Miniteam mit Bistum */}
                    {isAdmin && u.role === 'miniteam' && u.dioceseId && (
                      <button
                        onClick={() => dioceseAdminMutation.mutate({ uid: u.uid, isDioceseAdmin: !u.isDioceseAdmin })}
                        disabled={dioceseAdminMutation.isPending}
                        className={`text-[12px] disabled:opacity-40 px-2 py-1 rounded hover:bg-canvas transition-colors border ${
                          u.isDioceseAdmin ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink hover:border-hairline-strong'
                        }`}
                        title={u.isDioceseAdmin ? 'Bistums-Admin entziehen' : 'Zum Bistums-Admin ernennen (darf das Design des Bistums ändern)'}
                        aria-pressed={!!u.isDioceseAdmin}
                      >
                        🎨
                      </button>
                    )}

                    {/* Reset password (nicht für Geräte ohne Konto) */}
                    {u.isAnonymous ? null : resetSuccessUid === u.uid ? (
                      <span className="text-[12px] text-[#16a34a] px-2 py-1">✓ E-Mail gesendet</span>
                    ) : (
                      <button
                        onClick={() => resetPasswordMutation.mutate(u.uid)}
                        disabled={resetPasswordMutation.isPending || appUser?.uid === u.uid}
                        className="text-[12px] text-muted hover:text-ink disabled:opacity-40 px-2 py-1 rounded hover:bg-canvas transition-colors border border-transparent hover:border-hairline-strong"
                        title="Passwort-Reset-E-Mail senden"
                      >
                        🔑
                      </button>
                    )}

                    {/* Block / Unblock */}
                    <button
                      onClick={() => blockMutation.mutate({ uid: u.uid, blocked: u.blocked !== 1 })}
                      disabled={blockMutation.isPending || appUser?.uid === u.uid}
                      className="text-[12px] text-muted hover:text-ink disabled:opacity-40 px-2 py-1 rounded hover:bg-canvas transition-colors border border-transparent hover:border-hairline-strong"
                      title={u.blocked === 1 ? 'Entsperren' : 'Sperren'}
                    >
                      {u.blocked === 1 ? '🔓' : '🔒'}
                    </button>

                    {/* Delete */}
                    {confirmDeleteUid === u.uid ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12px] text-muted">Wirklich?</span>
                        <button
                          onClick={() => deleteMutation.mutate(u.uid)}
                          disabled={deleteMutation.isPending}
                          className="text-[12px] bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white px-2 py-1 rounded-pill transition-colors font-medium"
                        >
                          {deleteMutation.isPending ? '…' : 'Löschen'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteUid(null)}
                          className="text-[12px] text-muted hover:text-ink px-1.5 py-1 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteUid(u.uid)}
                        disabled={appUser?.uid === u.uid}
                        className="text-[12px] text-muted hover:text-red-600 disabled:opacity-40 px-2 py-1 rounded hover:bg-red-50 transition-colors border border-transparent hover:border-red-100"
                        title="Nutzende/n löschen"
                      >
                        🗑
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && !isLoading && (
              <tr>
                <td colSpan={(isAdmin ? 8 : 7) + (canManageTags ? 1 : 0)} className="px-5 py-6 text-muted text-[14px] text-center">
                  Keine Nutzenden gefunden.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      {actionError && (
        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mt-4 flex items-center justify-between">
          <p className="text-[#dc2626] text-[13px] font-mono">{actionError}</p>
          <button
            onClick={() => setActionError(null)}
            className="text-[#dc2626] text-[13px] hover:opacity-70 transition-opacity ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {bulkMode && (
        <BulkTagModal
          mode={bulkMode}
          users={selectedUsers}
          allTags={allTags}
          pending={bulkMutation.isPending}
          onConfirm={tagIds => bulkMutation.mutate({ users: selectedUsers, mode: bulkMode, tagIds })}
          onClose={() => setBulkMode(null)}
        />
      )}

      {editingTagsUid && (() => {
        const user = users.find(u => u.uid === editingTagsUid)
        if (!user) return null
        return (
          <TagEditModal
            user={user}
            allTags={allTags}
            onSave={(tagIds) => {
              assignTagsMutation.mutate(
                { uid: editingTagsUid, tagIds },
                { onSuccess: () => setEditingTagsUid(null) },
              )
            }}
            onClose={() => setEditingTagsUid(null)}
            onCreateTag={(name) => createTagMutation.mutate(name)}
          />
        )
      })()}
    </div>
  )
}
