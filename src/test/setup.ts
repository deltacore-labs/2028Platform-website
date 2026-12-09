import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Zeitzone fixieren, damit Datumstests überall gleich laufen.
process.env.TZ = 'Europe/Berlin'

// Sicherheitsnetz: echte Firebase-Initialisierung darf in Tests nie passieren.
vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({})) }))

afterEach(() => cleanup())
