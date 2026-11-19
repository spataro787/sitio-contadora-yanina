import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getAdminInquiries: vi.fn(),
  getCalendarEvents: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getAdminInquiries: mocks.getAdminInquiries,
    getCalendarEvents: mocks.getCalendarEvents,
  }
})

import { AdminDashboard } from '../AdminDashboard'

afterEach(cleanup)

describe('AdminDashboard', () => {
  beforeEach(() => {
    mocks.getAdminInquiries.mockReset().mockResolvedValue({ data: [], pagination: { page: 1, limit: 5 } })
    mocks.getCalendarEvents.mockReset().mockResolvedValue([])
    mocks.useAuth.mockReturnValue({
      admin: { id: 'admin-id', name: 'Yanina', email: 'admin@example.test' },
      expireSession: vi.fn(),
    })
  })

  it('shows upcoming pending tax deadlines and their optional metadata', async () => {
    const startsAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    mocks.getCalendarEvents.mockResolvedValue([{
      id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
      title: 'Presentación de IVA',
      description: '',
      eventType: 'deadline',
      startsAt,
      endsAt: null,
      allDay: true,
      status: 'pending',
      clientId: null,
      clientName: null,
      reminderType: 'none',
      customReminderAt: null,
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
      createdAt: startsAt,
      updatedAt: startsAt,
    }])

    render(<MemoryRouter><AdminDashboard /></MemoryRouter>)

    expect(await screen.findByText('Presentación de IVA')).toBeInTheDocument()
    expect(screen.getByText('IVA · ARCA · 2026-10')).toBeInTheDocument()
  })

  it('shows pending tasks and appointments from the agenda', async () => {
    const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
    mocks.getCalendarEvents.mockResolvedValue([{
      id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
      title: 'Revisar documentación',
      description: '',
      eventType: 'task',
      startsAt,
      endsAt: null,
      allDay: true,
      status: 'pending',
      clientId: null,
      clientName: null,
      reminderType: 'none',
      customReminderAt: null,
      taxType: null,
      taxAgency: null,
      taxPeriod: null,
      createdAt: startsAt,
      updatedAt: startsAt,
    }])

    render(<MemoryRouter><AdminDashboard /></MemoryRouter>)

    expect(await screen.findByText('Revisar documentación')).toBeInTheDocument()
    expect(screen.getByText('Tarea')).toBeInTheDocument()
  })
})
