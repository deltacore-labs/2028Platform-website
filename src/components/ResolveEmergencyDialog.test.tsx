import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ResolveEmergencyDialog } from './ResolveEmergencyDialog'

function setup(props: Partial<React.ComponentProps<typeof ResolveEmergencyDialog>> = {}) {
  const onCancel = vi.fn()
  const onConfirm = vi.fn()
  render(
    <ResolveEmergencyDialog
      reportLabel="Notfall – Max Melder"
      isPending={false}
      error={null}
      onCancel={onCancel}
      onConfirm={onConfirm}
      {...props}
    />,
  )
  return { onCancel, onConfirm, user: userEvent.setup() }
}

const confirmButton = () => screen.getByRole('button', { name: 'Notfall abschließen' })

describe('ResolveEmergencyDialog', () => {
  it('zeigt Pflichtfeld „Was wurde gemacht?“ und Bestätigungsfeld, Abschluss ist zunächst gesperrt', () => {
    setup()
    expect(screen.getByRole('dialog', { name: /Notfall abschließen/ })).toBeInTheDocument()
    expect(screen.getByLabelText(/Was wurde gemacht\?/)).toBeRequired()
    expect(screen.getByRole('checkbox', { name: /bestätige/i })).not.toBeChecked()
    expect(confirmButton()).toBeDisabled()
  })

  it('bleibt gesperrt, wenn nur die Notiz oder nur die Bestätigung gesetzt ist', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText(/Was wurde gemacht\?/), 'Erste Hilfe')
    expect(confirmButton()).toBeDisabled()
    await user.clear(screen.getByLabelText(/Was wurde gemacht\?/))
    await user.click(screen.getByRole('checkbox', { name: /bestätige/i }))
    expect(confirmButton()).toBeDisabled()
  })

  it('akzeptiert keine reine Leerzeichen-Notiz', async () => {
    const { user, onConfirm } = setup()
    await user.type(screen.getByLabelText(/Was wurde gemacht\?/), '    ')
    await user.click(screen.getByRole('checkbox', { name: /bestätige/i }))
    expect(confirmButton()).toBeDisabled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('übergibt die getrimmte Notiz nach Bestätigung', async () => {
    const { user, onConfirm } = setup()
    await user.type(screen.getByLabelText(/Was wurde gemacht\?/), '  Person versorgt  ')
    await user.click(screen.getByRole('checkbox', { name: /bestätige/i }))
    await user.click(confirmButton())
    expect(onConfirm).toHaveBeenCalledWith('Person versorgt')
  })

  it('bricht per Button und per Escape ab', async () => {
    const { user, onCancel } = setup()
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))
    await user.keyboard('{Escape}')
    expect(onCancel).toHaveBeenCalledTimes(2)
  })

  it('zeigt Fehlermeldungen vom Server und sperrt während des Speicherns', () => {
    setup({ error: 'Nur der Übernehmer kann diesen Notfall abschließen', isPending: true })
    expect(screen.getByRole('alert')).toHaveTextContent('Nur der Übernehmer kann diesen Notfall abschließen')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeDisabled()
  })
})
