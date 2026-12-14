import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  getAdminNotifications: vi.fn(),
  refreshAdminNotifications: vi.fn(),
  markAdminNotificationRead: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getAdminNotifications: mocks.getAdminNotifications,
    refreshAdminNotifications: mocks.refreshAdminNotifications,
    markAdminNotificationRead: mocks.markAdminNotificationRead,
  }
})

import { AdminNotifications } from '../AdminNotifications'

afterEach(cleanup)

describe('AdminNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({ expireSession: vi.fn() })
    mocks.getAdminNotifications.mockResolvedValue([])
    mocks.refreshAdminNotifications.mockResolvedValue([])
    mocks.markAdminNotificationRead.mockResolvedValue(undefined)
  })

  it('loads notifications without generating them and refreshes only on explicit action', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminNotifications /></MemoryRouter>)

    expect(mocks.getAdminNotifications).toHaveBeenCalledWith(expect.any(Function))
    expect(mocks.refreshAdminNotifications).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Notificaciones' }))
    await user.click(screen.getByRole('button', { name: 'Actualizar recordatorios' }))

    expect(mocks.refreshAdminNotifications).toHaveBeenCalledWith(expect.any(Function))
  })
})
