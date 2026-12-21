import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EnforceMatrixRolesDialog } from './EnforceMatrixRolesDialog'

function setup(over: Partial<React.ComponentProps<typeof EnforceMatrixRolesDialog>> = {}) {
  const props = {
    isPending: false,
    result: null,
    error: null,
    onCancel: vi.fn(),
    onConfirm: vi.fn(),
    onClose: vi.fn(),
    ...over,
  }
  render(<EnforceMatrixRolesDialog {...props} />)
  return { props, user: userEvent.setup() }
}

describe('EnforceMatrixRolesDialog', () => {
  it('erklärt die Wirkung und setzt den Fokus auf „Abbrechen“', () => {
    setup()
    const dialog = screen.getByRole('dialog', { name: 'Matrix-Rollen durchsetzen' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveTextContent('Mini-Team')
    expect(dialog).toHaveTextContent('gesperrt')
    expect(dialog).toHaveTextContent('Nur Leiter und Admins behalten Zugang')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
  })

  it('bestätigt über „Jetzt durchsetzen“', async () => {
    const { props, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Jetzt durchsetzen' }))
    expect(props.onConfirm).toHaveBeenCalledTimes(1)
  })

  it('bricht mit Escape ab, aber nicht während der Ausführung', async () => {
    const first = setup()
    await first.user.keyboard('{Escape}')
    expect(first.props.onCancel).toHaveBeenCalledTimes(1)
  })

  it('ignoriert Escape während der Ausführung', async () => {
    const { props, user } = setup({ isPending: true })
    await user.keyboard('{Escape}')
    expect(props.onCancel).not.toHaveBeenCalled()
  })

  it('hält den Fokus mit Tab im Dialog', async () => {
    const { user } = setup()
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Jetzt durchsetzen' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Jetzt durchsetzen' })).toHaveFocus()
  })

  it('zeigt das Ergebnis mit Anzahl und schließt über „Schließen“', async () => {
    const { props, user } = setup({ result: { locked: 3, failed: [] } })
    expect(screen.getByRole('status')).toHaveTextContent('3 Konten gesperrt.')
    expect(screen.queryByRole('button', { name: 'Jetzt durchsetzen' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(props.onClose).toHaveBeenCalledTimes(1)
  })

  it('verwendet den Singular bei einem gesperrten Konto', () => {
    setup({ result: { locked: 1, failed: [] } })
    expect(screen.getByRole('status')).toHaveTextContent('1 Konto gesperrt.')
  })

  it('nennt fehlgeschlagene Konten mit UID als Fehler', () => {
    setup({ result: { locked: 1, failed: ['u9'] } })
    expect(screen.getByRole('alert')).toHaveTextContent('1 Konto konnte nicht gesperrt werden')
    expect(screen.getByRole('alert')).toHaveTextContent('u9')
  })

  it('zeigt einen Fehlertext als Alert', () => {
    setup({ error: 'Kaputt' })
    expect(screen.getByRole('alert')).toHaveTextContent('Kaputt')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
