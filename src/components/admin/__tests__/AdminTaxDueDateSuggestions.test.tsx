import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiClientError } from '../../../services/apiClient'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  getTaxDueDateSuggestions: vi.fn(),
  getTaxDueDateSuggestion: vi.fn(),
  getTaxDueDateSuggestionEvents: vi.fn(),
  confirmTaxDueDateSuggestion: vi.fn(),
  rejectTaxDueDateSuggestion: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getTaxDueDateSuggestions: mocks.getTaxDueDateSuggestions,
    getTaxDueDateSuggestion: mocks.getTaxDueDateSuggestion,
    getTaxDueDateSuggestionEvents: mocks.getTaxDueDateSuggestionEvents,
    confirmTaxDueDateSuggestion: mocks.confirmTaxDueDateSuggestion,
    rejectTaxDueDateSuggestion: mocks.rejectTaxDueDateSuggestion,
  }
})

import { AdminTaxDueDateSuggestions } from '../AdminTaxDueDateSuggestions'

afterEach(cleanup)

const suggestion = {
  id: '98bca63e-dfed-478f-9f4b-5ed1abca24b8',
  clientId: 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18',
  clientName: 'KANQUI SAS',
  obligationId: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
  obligationName: 'IVA',
  frequency: 'monthly' as const,
  fiscalYear: 2026,
  fiscalMonth: 10,
  suggestedDueDate: '2026-11-18',
  source: 'arca_official' as const,
  sourceUrl: 'https://www.arca.gob.ar/vencimientos/',
  sourceRecordKey: 'iva-2026-10',
  sourceTaxIdentifier: 'IVA_GENERAL',
  sourceTaxName: 'IVA',
  sourceDescription: 'Declaración mensual de IVA',
  cuitEnding: 6,
  sourceData: {},
  consultedAt: '2026-10-01T10:00:00.000Z',
  status: 'pending' as const,
  reviewedBy: null,
  reviewedAt: null,
  reviewNotes: '',
  confirmedPeriodId: null,
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-01T10:00:00.000Z',
}

const createdEvent = {
  id: 'e90c9cf3-3ef9-4214-9c31-5e790ef49caf',
  suggestionId: suggestion.id,
  clientId: suggestion.clientId,
  eventType: 'created' as const,
  actorType: 'system' as const,
  actorAdminId: null,
  actorAdminEmail: null,
  occurredAt: '2026-10-01T10:00:00.000Z',
  previousStatus: null,
  newStatus: 'pending' as const,
  relatedSuggestionId: null,
  periodId: null,
  metadata: {},
}

describe('AdminTaxDueDateSuggestions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({ expireSession: vi.fn() })
    mocks.getTaxDueDateSuggestions.mockResolvedValue([suggestion])
    mocks.getTaxDueDateSuggestion.mockResolvedValue(suggestion)
    mocks.getTaxDueDateSuggestionEvents.mockResolvedValue([createdEvent])
    mocks.confirmTaxDueDateSuggestion.mockResolvedValue({ ...suggestion, status: 'confirmed' })
    mocks.rejectTaxDueDateSuggestion.mockResolvedValue({ ...suggestion, status: 'rejected' })
  })

  it('lists filtered suggestions and loads their detail and read-only event history', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    expect(await screen.findByText('KANQUI SAS')).toBeInTheDocument()
    expect(screen.getByText('Mensual · 2026-10')).toBeInTheDocument()
    expect(screen.getByText(/ARCA oficial · Consultada/)).toBeInTheDocument()
    expect(mocks.getTaxDueDateSuggestions).toHaveBeenCalledWith(
      { status: 'pending', includeTestFixtures: false },
      expect.any(Function),
    )

    await user.click(screen.getByRole('button', { name: 'Ver detalle: IVA, KANQUI SAS' }))
    expect(await screen.findByText('Registro manual de fuente oficial ARCA')).toBeInTheDocument()
    expect(screen.getByText('Consultada')).toBeInTheDocument()
    expect(await screen.findByText('Sugerencia creada')).toBeInTheDocument()
    expect(mocks.getTaxDueDateSuggestion).toHaveBeenCalledWith(suggestion.id, expect.any(Function))
    expect(mocks.getTaxDueDateSuggestionEvents).toHaveBeenCalledWith(suggestion.id, expect.any(Function))

    await user.selectOptions(screen.getByLabelText('Estado'), 'confirmed')
    await waitFor(() => {
      expect(mocks.getTaxDueDateSuggestions).toHaveBeenLastCalledWith(
        { status: 'confirmed', includeTestFixtures: false },
        expect.any(Function),
      )
    })
  })

  it('requires explicit confirmation and shows a success state after confirming', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Ver detalle: IVA, KANQUI SAS' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar sugerencia' }))

    const dialog = screen.getByRole('dialog', { name: 'Confirmar sugerencia' })
    expect(within(dialog).getByText(/Fecha sugerida/)).toBeInTheDocument()
    expect(within(dialog).getByText(/no será sobrescrita/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar vencimiento' }))

    expect(mocks.confirmTaxDueDateSuggestion).toHaveBeenCalledWith(suggestion.id, expect.any(Function))
    expect(await screen.findByRole('status')).toHaveTextContent(/quedó confirmada/)
    expect(screen.getByText('Confirmada')).toBeInTheDocument()
  })

  it('rejects with optional notes and reports the result', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Ver detalle: IVA, KANQUI SAS' }))
    await user.click(await screen.findByRole('button', { name: 'Rechazar' }))
    const dialog = screen.getByRole('dialog', { name: 'Rechazar sugerencia' })
    await user.type(within(dialog).getByLabelText(/Notas de revisión/), 'Fuente pendiente de corroboración')
    await user.click(within(dialog).getByRole('button', { name: 'Rechazar sugerencia' }))

    expect(mocks.rejectTaxDueDateSuggestion).toHaveBeenCalledWith(
      suggestion.id,
      'Fuente pendiente de corroboración',
      expect.any(Function),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(/No se modificaron períodos fiscales/)
  })

  it('shows a protected-date conflict without changing the pending suggestion', async () => {
    const user = userEvent.setup()
    mocks.confirmTaxDueDateSuggestion.mockRejectedValue(new ApiClientError(
      'El período ya tiene una fecha distinta; no se modificó la fecha existente.',
      409,
      'TAX_OBLIGATION_PERIOD_CONFLICT',
    ))
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Ver detalle: IVA, KANQUI SAS' }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar sugerencia' }))
    await user.click(screen.getByRole('button', { name: 'Confirmar vencimiento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/Conflicto de fecha/)
    expect(screen.getByRole('alert')).toHaveTextContent(/La sugerencia sigue pendiente/)
    expect(screen.getAllByText('Pendiente')).toHaveLength(2)
    expect(mocks.rejectTaxDueDateSuggestion).not.toHaveBeenCalled()
  })

  it('shows the empty state when there are no suggestions', async () => {
    mocks.getTaxDueDateSuggestions.mockResolvedValue([])
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    expect(await screen.findByText('No hay sugerencias pendientes de revisión.')).toBeInTheDocument()
  })

  it('only loads fixtures after explicit opt-in and labels them non-official', async () => {
    const user = userEvent.setup()
    const fixture = {
      ...suggestion,
      source: 'test_fixture' as const,
      sourceUrl: 'https://example.test/fixtures/arca-suggestion/test',
      sourceTaxIdentifier: 'TEST_FIXTURE',
      sourceTaxName: 'PRUEBA — NO OFICIAL',
      sourceDescription: 'Aceptación web Agustin',
      cuitEnding: null,
      sourceData: {
        fixture: true,
        fixtureLabel: 'Aceptación web Agustin',
        warning: 'PRUEBA — NO OFICIAL',
      },
    }
    mocks.getTaxDueDateSuggestions
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([fixture])
    mocks.getTaxDueDateSuggestion.mockResolvedValue(fixture)
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    await user.click(screen.getByLabelText('Incluir fixtures PRUEBA — NO OFICIAL'))
    expect(await screen.findByText(/PRUEBA — NO OFICIAL/, { selector: 'small' })).toBeInTheDocument()
    expect(mocks.getTaxDueDateSuggestions).toHaveBeenLastCalledWith(
      { status: 'pending', includeTestFixtures: true },
      expect.any(Function),
    )

    await user.click(screen.getByRole('button', { name: 'Ver detalle: IVA, KANQUI SAS' }))
    expect((await screen.findAllByText('Aceptación web Agustin')).length).toBeGreaterThan(0)
    expect(screen.getByText(/no corresponde a una publicación de ARCA/i)).toBeInTheDocument()
  })

  it('shows a list error instead of presenting a success-shaped empty state', async () => {
    mocks.getTaxDueDateSuggestions.mockRejectedValue(new ApiClientError('Servicio no disponible.'))
    render(<MemoryRouter><AdminTaxDueDateSuggestions /></MemoryRouter>)

    expect(await screen.findByRole('alert')).toHaveTextContent('Servicio no disponible.')
    expect(screen.queryByText('No hay sugerencias pendientes de revisión.')).not.toBeInTheDocument()
  })
})
