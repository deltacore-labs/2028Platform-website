import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge } from './ui'

describe('Badge', () => {
  it('reicht seine Farbe als CSS-Variable weiter, damit der dunkle Modus sie aufhellen kann', () => {
    render(<Badge color="#0057d2">Offen</Badge>)
    const badge = screen.getByText('Offen')
    expect(badge).toHaveClass('status-badge')
    expect(badge.style.getPropertyValue('--badge-color')).toBe('#0057d2')
  })

  it('behält Rand und Tönung aus der Farbe', () => {
    render(<Badge color="#188918">Fertig</Badge>)
    const badge = screen.getByText('Fertig')
    expect(badge.style.borderColor).not.toBe('')
    expect(badge.style.backgroundColor).not.toBe('')
  })
})
