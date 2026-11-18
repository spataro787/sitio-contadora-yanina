import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider, useAuth } from '../AuthContext'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function SessionStatus() {
  const { isCheckingSession } = useAuth()
  return <span>{isCheckingSession ? 'Checking session' : 'Session ready'}</span>
}

describe('AuthProvider', () => {
  it('does not request an API session on the local demo route', async () => {
    const fetch = vi.spyOn(window, 'fetch')

    render(
      <MemoryRouter initialEntries={['/admin/demo']}>
        <AuthProvider><SessionStatus /></AuthProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Session ready')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })
})
