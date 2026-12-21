import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'

const fetchAcc = vi.fn()
const saveAcc = vi.fn()
vi.mock('../api/accommodation', () => ({
  fetchAccommodation: (...a: unknown[]) => fetchAcc(...a),
  saveAccommodation: (...a: unknown[]) => saveAcc(...a),
}))

import { GroupAccommodation } from './GroupAccommodation'

const EMPTY = { name: null, address: null, phone: null, lat: null, lng: null }

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={client}>
      <GroupAccommodation groupId="g1" groupName="Gruppe Nord" />
    </QueryClientProvider>,
  )
  return { ...utils, user: userEvent.setup() }
}

beforeEach(() => {
  fetchAcc.mockReset()
  saveAcc.mockReset()
})

describe('GroupAccommodation', () => {
  it('befüllt die Felder aus dem Server', async () => {
    fetchAcc.mockResolvedValue({ name: 'Hotel Roma', address: 'Via Roma 1', phone: '+39 06 123', lat: 41.9028, lng: 12.4964 })
    renderCard()
    expect(await screen.findByLabelText('Name der Unterkunft')).toHaveValue('Hotel Roma')
    expect(screen.getByLabelText('Adresse')).toHaveValue('Via Roma 1')
    expect(screen.getByLabelText('Telefon')).toHaveValue('+39 06 123')
    expect(screen.getByLabelText('Breitengrad')).toHaveValue('41.9028')
    expect(screen.getByLabelText('Längengrad')).toHaveValue('12.4964')
  })

  it('zeigt leere Felder bei null', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    renderCard()
    expect(await screen.findByLabelText('Name der Unterkunft')).toHaveValue('')
    expect(screen.getByLabelText('Breitengrad')).toHaveValue('')
  })

  it('setzt maxLength passend zu den Serverlimits', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    renderCard()
    expect(await screen.findByLabelText('Name der Unterkunft')).toHaveAttribute('maxLength', '120')
    expect(screen.getByLabelText('Adresse')).toHaveAttribute('maxLength', '300')
    expect(screen.getByLabelText('Telefon')).toHaveAttribute('maxLength', '40')
  })

  it('blockiert ungültige Eingaben mit Fehlertext und ruft nicht den Server', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    const { user } = renderCard()
    await user.type(await screen.findByLabelText('Telefon'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('Nur Ziffern und + ( ) / - erlaubt')).toBeInTheDocument()
    expect(screen.getByLabelText('Telefon')).toHaveAttribute('aria-invalid', 'true')
    expect(saveAcc).not.toHaveBeenCalled()
  })

  it('sendet Komma-Koordinaten als Zahlen und meldet „Gespeichert“', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    saveAcc.mockResolvedValue({ ...EMPTY, lat: 41.9028, lng: 12.4964 })
    const { user } = renderCard()
    await user.type(await screen.findByLabelText('Breitengrad'), '41,9028')
    await user.type(screen.getByLabelText('Längengrad'), '12,4964')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(saveAcc).toHaveBeenCalledWith('g1', { ...EMPTY, lat: 41.9028, lng: 12.4964 }))
    expect(await screen.findByRole('status')).toHaveTextContent('Gespeichert')
  })

  it('sendet Nur-Leerzeichen-Felder als null', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    saveAcc.mockResolvedValue(EMPTY)
    const { user } = renderCard()
    await user.type(await screen.findByLabelText('Name der Unterkunft'), '   ')
    await user.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(saveAcc).toHaveBeenCalledWith('g1', EMPTY))
  })

  it('zeigt bei 403 die Berechtigungsmeldung', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    saveAcc.mockRejectedValue(new ApiError('Forbidden', 403))
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Dafür fehlt die Berechtigung.')
  })

  it('zeigt den Servertext bei 400', async () => {
    fetchAcc.mockResolvedValue(EMPTY)
    saveAcc.mockRejectedValue(new ApiError('Ungültige Koordinaten', 400))
    const { user } = renderCard()
    await user.click(await screen.findByRole('button', { name: 'Speichern' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ungültige Koordinaten')
  })
})
