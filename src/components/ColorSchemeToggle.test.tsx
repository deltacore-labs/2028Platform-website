import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ColorSchemePreference } from '../theme/themes'

const setColorSchemePreference = vi.fn()
let preference: ColorSchemePreference = 'system'
vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ colorSchemePreference: preference, setColorSchemePreference }),
}))

import { ColorSchemeToggle } from './ColorSchemeToggle'

describe('ColorSchemeToggle', () => {
  beforeEach(() => {
    setColorSchemePreference.mockReset()
    preference = 'system'
  })

  it('bietet System, Hell und Dunkel als Auswahl an und markiert die aktuelle Wahl', () => {
    preference = 'dark'
    render(<ColorSchemeToggle />)
    expect(screen.getByRole('radiogroup', { name: 'Darstellung' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'Hell' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: 'Dunkel' })).toHaveAttribute('aria-checked', 'true')
  })

  it.each([['Hell', 'light'], ['Dunkel', 'dark'], ['System', 'system']] as const)('„%s“ setzt %s', async (label, value) => {
    preference = value === 'system' ? 'dark' : 'system'
    render(<ColorSchemeToggle />)
    await userEvent.setup().click(screen.getByRole('radio', { name: label }))
    expect(setColorSchemePreference).toHaveBeenCalledWith(value)
  })

  it('lässt sich per Pfeiltasten bedienen (Roving Tabindex)', async () => {
    render(<ColorSchemeToggle />)
    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('radio', { name: 'Hell' })).toHaveAttribute('tabindex', '-1')
    screen.getByRole('radio', { name: 'System' }).focus()
    await userEvent.setup().keyboard('{ArrowRight}')
    expect(setColorSchemePreference).toHaveBeenCalledWith('light')
  })
})
