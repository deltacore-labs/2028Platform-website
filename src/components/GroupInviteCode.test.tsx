import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { inviteCodeShareText } from '../lib/inviteCode'

const fetchCode = vi.fn()
const rotateCode = vi.fn()
vi.mock('qrcode', () => ({ default: { toDataURL: () => Promise.resolve('data:image/png;base64,AAA') } }))
vi.mock('../api/groups', () => ({
  fetchGroupInviteCode: (...a: unknown[]) => fetchCode(...a),
  rotateGroupInviteCode: (...a: unknown[]) => rotateCode(...a),
}))

import { GroupInviteCode } from './GroupInviteCode'

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={client}>
      <GroupInviteCode groupId="g1" groupName="Gruppe Nord" />
    </QueryClientProvider>,
  )
  return { ...utils, user: userEvent.setup() }
}

beforeEach(() => {
  fetchCode.mockReset().mockResolvedValue('123456')
  rotateCode.mockReset()
})

describe('GroupInviteCode', () => {
  it('kopiert einen Text mit Gruppenname und Code', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const { user } = renderCard()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Link und Code kopieren' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(inviteCodeShareText('Gruppe Nord', '123456')))
    expect(await screen.findByText('✓ Kopiert')).toBeInTheDocument()
  })

  it('meldet, wenn Kopieren nicht möglich ist', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    const { user } = renderCard()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await user.click(await screen.findByRole('button', { name: 'Link und Code kopieren' }))
    expect(await screen.findByText('Kopieren nicht möglich')).toBeInTheDocument()
  })

  it('teilt über navigator.share, wenn vorhanden', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    try {
      const { user } = renderCard()
      await user.click(await screen.findByRole('button', { name: 'Teilen' }))
      await waitFor(() => expect(share).toHaveBeenCalledWith({ text: inviteCodeShareText('Gruppe Nord', '123456') }))
    } finally {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
    }
  })

  it('zeigt den Beitrittslink zum Nachlesen', async () => {
    renderCard()
    expect(await screen.findByText('https://rom2028-app.deltacorelabs.de/g/123456')).toBeInTheDocument()
  })

  it('zeigt ohne navigator.share keinen Teilen-Button', async () => {
    renderCard()
    await screen.findByText('123-456')
    expect(screen.queryByRole('button', { name: 'Teilen' })).not.toBeInTheDocument()
  })
})
