
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCalendarEvents: vi.fn(),
  getCalendarClientOptions: vi.fn(),
  createCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getCalendarEvents: mocks.getCalendarEvents,
    getCalendarClientOptions: mocks.getCalendarClientOptions,
    createCalendarEvent: mocks.createCalendarEvent,
    deleteCalendarEvent: mocks.deleteCalendarEvent,
  }
})

import { AdminCalendar } from '../AdminCalendar'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('AdminCalendar', () => {
  beforeEach(() => {
    mocks.getCalendarEvents.mockReset().mockResolvedValue([])
    mocks.getCalendarClientOptions.mockReset().mockResolvedValue([])
    mocks.createCalendarEvent.mockReset()
    mocks.deleteCalendarEvent.mockReset().mockResolvedValue(undefined)
    mocks.useAuth.mockReturnValue({ expireSession: vi.fn() })
  })

  it('loads the calendar and switches between monthly, weekly, and daily views', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminCalendar /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Agenda' })).toBeInTheDocument()
    expect(mocks.getCalendarEvents).toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Vencimientos' }))
    expect(await screen.findByText('No hay vencimientos en este período.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Semana' }))
    expect(screen.getAllByRole('button', { name: 'Agregar' }).length).toBe(7)

    await user.click(screen.getByRole('button', { name: 'Día' }))
    expect(screen.getAllByRole('button', { name: 'Agregar' })).toHaveLength(1)
  }, 20_000)

  it('opens the event form with accessible controls', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminCalendar /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Nuevo evento' }))

    expect(screen.getByRole('dialog', { name: 'Crear evento' })).toBeInTheDocument()
    expect(screen.getByLabelText('Título')).toBeInTheDocument()
    expect(screen.getByLabelText('Recordatorio')).toBeInTheDocument()
  })

  it('filters the calendar to tax deadlines', async () => {
    const user = userEvent.setup()
    const startsAt = new Date().toISOString()
    const common = {
      description: '',
      startsAt,
      endsAt: null,
      allDay: false,
      status: 'pending' as const,
      clientId: null,
      clientName: null,
      reminderType: 'none' as const,
      customReminderAt: null,
      taxType: null,
      taxAgency: null,
      taxPeriod: null,
      createdAt: startsAt,
      updatedAt: startsAt,
    }
    mocks.getCalendarEvents.mockResolvedValue([
      { ...common, id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8', title: 'Consulta de agenda', eventType: 'appointment' },
      { ...common, id: 'e90c9cf3-3ef9-4214-9c31-5e790ef49caf', title: 'Pago de IVA', eventType: 'deadline', taxType: 'IVA' },
    ])

    render(<MemoryRouter><AdminCalendar /></MemoryRouter>)
    expect(await screen.findByRole('button', { name: /Consulta de agenda/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pago de IVA/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Vencimientos' }))

    expect(screen.queryByRole('button', { name: /Consulta de agenda/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Pago de IVA/ })).toBeInTheDocument()
  })

  it('shows task events and defaults new work items to task type', async () => {
    const user = userEvent.setup()
    const startsAt = new Date().toISOString()
    const common = {
      description: '',
      startsAt,
      endsAt: null,
      allDay: false,
      status: 'pending' as const,
      clientId: null,
      clientName: null,
      reminderType: 'none' as const,
      customReminderAt: null,
      taxType: null,
      taxAgency: null,
      taxPeriod: null,
      createdAt: startsAt,
      updatedAt: startsAt,
    }
    mocks.getCalendarEvents.mockResolvedValue([
      { ...common, id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8', title: 'Turno del cliente', eventType: 'appointment' },
      { ...common, id: 'e90c9cf3-3ef9-4214-9c31-5e790ef49caf', title: 'Preparar trámite', eventType: 'task' },
    ])

    render(<MemoryRouter><AdminCalendar initialFilter="tasks" heading="Trabajos y trámites" /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Trabajos y trámites' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /Preparar trámite/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Turno del cliente/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Nuevo evento' }))
    expect(screen.getByLabelText('Tipo')).toHaveValue('task')
  })

  it('creates a deadline with optional tax details from the deadline filter', async () => {
    const user = userEvent.setup()
    const startsAt = new Date().toISOString()
    const deadline = {
      id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
      title: 'Presentación de IVA',
      description: '',
      eventType: 'deadline' as const,
      startsAt,
      endsAt: null,
      allDay: false,
      status: 'pending' as const,
      clientId: null,
      clientName: null,
      reminderType: 'none' as const,
      customReminderAt: null,
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
      createdAt: startsAt,
      updatedAt: startsAt,
    }
    mocks.createCalendarEvent.mockResolvedValue(deadline)

    render(<MemoryRouter><AdminCalendar /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: 'Vencimientos' }))
    await user.click(screen.getByRole('button', { name: 'Nuevo evento' }))

    expect(screen.getByLabelText('Tipo')).toHaveValue('deadline')
    await user.type(screen.getByLabelText('Título'), 'Presentación de IVA')
    await user.type(screen.getByLabelText('Impuesto o concepto (opcional)'), 'IVA')
    await user.type(screen.getByLabelText('Organismo (opcional)'), 'ARCA')
    await user.type(screen.getByLabelText('Período fiscal (opcional)'), '2026-10')
    await user.click(screen.getByRole('button', { name: 'Crear evento' }))

    expect(mocks.createCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'deadline',
        taxType: 'IVA',
        taxAgency: 'ARCA',
        taxPeriod: '2026-10',
      }),
      expect.any(Function),
    )
  })

  it('deletes an event from its edit form after confirmation', async () => {
    const user = userEvent.setup()
    const startsAt = new Date().toISOString()
    mocks.getCalendarEvents.mockResolvedValue([{
      id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
      title: 'Evento para eliminar',
      description: '',
      eventType: 'appointment',
      startsAt,
      endsAt: null,
      allDay: false,
      status: 'pending',
      clientId: null,
      clientName: null,
      reminderType: 'none',
      customReminderAt: null,
      createdAt: startsAt,
      updatedAt: startsAt,
    }])
    mocks.deleteCalendarEvent.mockImplementation(async () => {
      mocks.getCalendarEvents.mockResolvedValue([])
    })
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<MemoryRouter><AdminCalendar /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Evento para eliminar/ }))
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))

    expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(
      '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
      expect.any(Function),
    )

    await user.click(screen.getByRole('button', { name: 'Vencimientos' }))
    expect(await screen.findByText('No hay vencimientos en este período.')).toBeInTheDocument()
  })
})