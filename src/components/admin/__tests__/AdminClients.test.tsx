import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  getAdminClients: vi.fn(),
  createAdminClient: vi.fn(),
  updateAdminClient: vi.fn(),
  getClientTaxObligations: vi.fn(),
  createClientTaxObligations: vi.fn(),
  createTestFixtureTaxDueDateSuggestion: vi.fn(),
  updateArcaObligationMapping: vi.fn(),
  createOfficialTaxDueDateSuggestion: vi.fn(),
  createTaxObligationPeriod: vi.fn(),
  updateTaxObligationPeriod: vi.fn(),
  getTaxObligationPeriodHistory: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getAdminClients: mocks.getAdminClients,
    createAdminClient: mocks.createAdminClient,
    updateAdminClient: mocks.updateAdminClient,
    getClientTaxObligations: mocks.getClientTaxObligations,
    createClientTaxObligations: mocks.createClientTaxObligations,
    createTestFixtureTaxDueDateSuggestion: mocks.createTestFixtureTaxDueDateSuggestion,
    updateArcaObligationMapping: mocks.updateArcaObligationMapping,
    createOfficialTaxDueDateSuggestion: mocks.createOfficialTaxDueDateSuggestion,
    createTaxObligationPeriod: mocks.createTaxObligationPeriod,
    updateTaxObligationPeriod: mocks.updateTaxObligationPeriod,
    getTaxObligationPeriodHistory: mocks.getTaxObligationPeriodHistory,
  }
})

import { AdminClients } from '../AdminClients'

afterEach(cleanup)

const client = {
  id: 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18',
  name: 'KANQUI SAS',
  cuit: '30718253426',
  email: null,
  phone: null,
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
}
const createdPeriod = {
  id: '9c46bfde-9f4b-4bb5-b13a-6c8c8f4c2522',
  clientId: client.id,
  obligationId: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
  obligationName: 'DDJJ SICOSS',
  frequency: 'monthly' as const,
  period: '2026-03',
  dueDate: null,
  presentedOn: null,
  status: 'pending' as const,
  observations: '',
  createdBy: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
}

describe('AdminClients', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({ expireSession: vi.fn() })
    mocks.getAdminClients.mockResolvedValue([client])
    mocks.createAdminClient.mockResolvedValue(client)
    mocks.updateAdminClient.mockResolvedValue(client)
    mocks.getClientTaxObligations.mockResolvedValue([])
    mocks.createClientTaxObligations.mockResolvedValue([])
    mocks.createTestFixtureTaxDueDateSuggestion.mockResolvedValue({})
    mocks.updateArcaObligationMapping.mockResolvedValue({})
    mocks.createOfficialTaxDueDateSuggestion.mockResolvedValue({})
    mocks.createTaxObligationPeriod.mockResolvedValue(createdPeriod)
    mocks.updateTaxObligationPeriod.mockResolvedValue(createdPeriod)
    mocks.getTaxObligationPeriodHistory.mockResolvedValue([])
  })

  it('registers KANQUI without requiring an email or phone', async () => {
    const user = userEvent.setup()
    mocks.getAdminClients.mockResolvedValue([])
    mocks.createAdminClient.mockImplementation(async () => {
      mocks.getAdminClients.mockResolvedValue([client])
      return client
    })
    render(<MemoryRouter><AdminClients /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText(/Nombre o razón social/), 'KANQUI SAS')
    await user.type(screen.getByLabelText('CUIT'), '30-71825342-6')
    await user.click(screen.getByRole('button', { name: 'Registrar cliente' }))

    expect(mocks.createAdminClient).toHaveBeenCalledWith(
      { name: 'KANQUI SAS', cuit: '30-71825342-6', email: null, phone: null },
      expect.any(Function),
    )
    expect(await screen.findByRole('heading', { name: 'KANQUI SAS' })).toBeInTheDocument()
  })

  it('adds the eight specified obligations and creates a period without inventing dates', async () => {
    const user = userEvent.setup()
    let obligations: Array<{
      id: string
      clientId: string
      name: string
      frequency: 'monthly' | 'annual'
      fiscalYearEndMonth: number | null
      createdAt: string
      updatedAt: string
      periods: typeof createdPeriod[]
    }> = []
    mocks.getClientTaxObligations.mockImplementation(async () => obligations)
    mocks.createClientTaxObligations.mockImplementation(async (
      _clientId: string,
      inputs: Array<{ name: string; frequency: 'monthly' | 'annual'; fiscalYearEndMonth: number | null }>,
    ) => {
      obligations = inputs.map((input, index) => ({
        ...input,
        id: `6b16cc28-0677-4aa3-96e4-4a83020ce6b${index}`,
        clientId: client.id,
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
        periods: [],
      }))
      return obligations
    })
    render(<MemoryRouter><AdminClients /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: 'Agregar paquete KANQUI' }))
    expect(mocks.createClientTaxObligations).toHaveBeenCalledWith(
      client.id,
      expect.arrayContaining([
        { name: 'DDJJ SICOSS', frequency: 'monthly', fiscalYearEndMonth: null },
        { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
      ]),
      expect.any(Function),
    )
    await screen.findByText('DDJJ SICOSS')
    expect(obligations).toHaveLength(8)

    const firstObligation = screen.getByText('DDJJ SICOSS').closest('article')
    expect(firstObligation).not.toBeNull()
    await user.click(within(firstObligation!).getByRole('button', { name: 'Nuevo período' }))
    await user.type(screen.getByLabelText(/Período fiscal/), '2026-03')
    await user.click(screen.getByRole('button', { name: 'Registrar período' }))

    await waitFor(() => {
      expect(mocks.createTaxObligationPeriod).toHaveBeenCalledWith(client.id, obligations[0]!.id, {
        period: '2026-03',
        dueDate: null,
        presentedOn: null,
        status: 'pending',
        observations: '',
      }, expect.any(Function))
    })

  })

  it('creates a visibly non-official fixture for a specific client obligation', async () => {
    const user = userEvent.setup()
    const obligation = {
      id: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
      clientId: client.id,
      name: 'Prueba de integración Agenda',
      frequency: 'monthly' as const,
      fiscalYearEndMonth: null,
      arcaTaxIdentifier: null,
      arcaTaxName: null,
      arcaRegime: null,
      arcaSourceUrl: null,
      arcaRequiresCuitEnding: null,
      arcaMappedBy: null,
      arcaMappedAt: null,
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T10:00:00.000Z',
      periods: [],
    }
    mocks.getClientTaxObligations.mockResolvedValue([obligation])
    render(<MemoryRouter><AdminClients /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Fixture PRUEBA — NO OFICIAL/ }))
    await user.type(screen.getByLabelText(/Etiqueta del fixture/), 'Aceptación web Agustin período A')
    await user.type(screen.getByLabelText(/Período de prueba/), '2026-03')
    fireEvent.change(screen.getByLabelText(/Fecha de prueba/), { target: { value: '2026-04-15' } })
    await user.click(screen.getByRole('button', { name: 'Crear fixture de prueba' }))

    expect(mocks.createTestFixtureTaxDueDateSuggestion).toHaveBeenCalledWith(
      client.id,
      obligation.id,
      {
        frequency: 'monthly',
        fiscalYear: 2026,
        fiscalMonth: 3,
        suggestedDueDate: '2026-04-15',
        fixtureLabel: 'Aceptación web Agustin período A',
      },
      expect.any(Function),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(/PRUEBA — NO OFICIAL/)
  })
})
