import { signInWithCustomToken } from 'firebase/auth'
import { auth } from './firebase'

const API_BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? ''

function base64urlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

export async function signInWithPasskey(): Promise<void> {
  const challengeRes = await fetch(`${API_BASE}/v1/auth/passkey/challenge`)
  if (!challengeRes.ok) throw new Error('Challenge konnte nicht geladen werden.')
  const options = await challengeRes.json() as {
    challenge: string
    rpId: string
    allowCredentials: { type: string; id: string }[]
    userVerification: UserVerificationRequirement
    timeout: number
  }

  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: base64urlToBuffer(options.challenge),
      rpId: options.rpId,
      allowCredentials: (options.allowCredentials ?? []).map(c => ({
        type: 'public-key' as const,
        id: base64urlToBuffer(c.id),
      })),
      userVerification: options.userVerification ?? 'required',
      timeout: options.timeout ?? 300000,
    },
  }) as PublicKeyCredential | null

  if (!credential) throw new Error('Passkey-Anmeldung abgebrochen.')

  const response = credential.response as AuthenticatorAssertionResponse

  const body = {
    id: credential.id,
    rawId: bufferToBase64url(credential.rawId),
    type: credential.type,
    response: {
      clientDataJSON: bufferToBase64url(response.clientDataJSON),
      authenticatorData: bufferToBase64url(response.authenticatorData),
      signature: bufferToBase64url(response.signature),
      userHandle: response.userHandle ? bufferToBase64url(response.userHandle) : null,
    },
  }

  const verifyRes = await fetch(`${API_BASE}/v1/auth/passkey/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!verifyRes.ok) {
    const err = await verifyRes.json().catch(() => ({})) as { error?: string }
    throw new Error(err.error ?? 'Passkey-Verifikation fehlgeschlagen.')
  }

  const { customToken } = await verifyRes.json() as { customToken: string }
  await signInWithCustomToken(auth, customToken)
}
