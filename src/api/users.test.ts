import { describe, expect, it } from 'vitest'
import { mapApiUser } from './users'

const base = {
  uid: 'u1',
  name: 'Anna',
  role: 'participant' as const,
  group_id: 'g1',
  phone: null,
  diocese_id: null,
  matrix_user_id: null,
  matrix_username: null,
  has_account: true,
  blocked: 0,
  show_in_contacts: false,
  last_seen_at: null,
}

describe('mapApiUser', () => {
  it('mappt API-Tags auf vollständige Tags', () => {
    const user = mapApiUser({
      ...base,
      tags: [
        { id: 't1', name: 'Gruppe 1', groupId: 'g1', dioceseId: null },
        { id: 'role-leader', name: 'Leiter', role: 'leader' },
      ],
    })
    expect(user.tags).toEqual([
      { id: 't1', name: 'Gruppe 1', groupId: 'g1', role: null, dioceseId: null, createdBy: '', createdAt: '' },
      { id: 'role-leader', name: 'Leiter', groupId: null, role: 'leader', dioceseId: null, createdBy: '', createdAt: '' },
    ])
  })

  it('liefert ohne tags ein leeres Array', () => {
    expect(mapApiUser(base).tags).toEqual([])
  })
})
