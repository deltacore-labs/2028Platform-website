import type { AppUser, UserRole } from '../types'

export function makeUser(role: UserRole, overrides: Partial<AppUser> = {}): AppUser {
  return {
    uid: `uid-${role}`,
    name: `Test ${role}`,
    role,
    groupId: null,
    phone: null,
    dioceseId: null,
    matrixUserId: null,
    matrixUsername: null,
    hasAccount: true,
    isAnonymous: false,
    fcmToken: null,
    mustChangePassword: 0,
    blocked: 0,
    ...overrides,
  } as AppUser
}
