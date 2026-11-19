import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../../theme/ThemeProvider'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
  getAdminClients: vi.fn(),
  getClientTaxObligations: vi.fn(),
  getAdminInquiries: vi.fn(),
  getCalendarEvents: vi.fn(),
  getCalendarClientOptions: vi.fn(),
  getExtendedAdminResource: vi.fn(),
  createExtendedAdminResource: vi.fn(),
  updateExtendedAdminResource: vi.fn(),
}))

vi.mock('../../../auth/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../../services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/apiClient')>()
  return {
    ...actual,
    getAdminClients: mocks.getAdminClients,
    getClientTaxObligations: mocks.getClientTaxObligations,
    getAdminInquiries: mocks.getAdminInquiries,
    getCalendarEvents: mocks.getCalendarEvents,
    getCalendarClientOptions: mocks.getCalendarClientOptions,
    getExtendedAdminResource: mocks.getExtendedAdminResource,
    createExtendedAdminResource: mocks.createExtendedAdminResource,
    updateExtendedAdminResource: mocks.updateExtendedAdminResource,
  }
})

import { AdminDemoPanel } from '../AdminDemoPanel'

function renderDemo(route: string) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[route]}><AdminDemoPanel /></MemoryRouter></ThemeProvider>)
}

afterEach(cleanup)

describe('AdminDemoPanel', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({
      admin: { id: 'admin-id', name: 'Yanina', email: 'admin@example.test' },
      logout: vi.fn(),
      expireSession: vi.fn(),
    })
    mocks.getAdminClients.mockResolvedValue([])
    mocks.getClientTaxObligations.mockResolvedValue([])
    mocks.getAdminInquiries.mockResolvedValue({ data: [], pagination: { page: 1, limit: 20 } })
    mocks.getCalendarEvents.mockResolvedValue([])
    mocks.getCalendarClientOptions.mockResolvedValue([])
    mocks.getExtendedAdminResource.mockResolvedValue({ data: [] })
    mocks.createExtendedAdminResource.mockResolvedValue({})
    mocks.updateExtendedAdminResource.mockResolvedValue({})
  })

  it('keeps all 18 sections navigable and loads real clients through the API client', async () => {
    const user = userEvent.setup()
    const fetch = vi.spyOn(window, 'fetch')
    renderDemo('/admin/demo')
    const navigation = screen.getByRole('navigation', { name: 'Secciones de demostración' })

    for (const label of [
      'Consultas', 'Clientes', 'Agenda y turnos', 'Trabajos y trámites', 'Vencimientos',
      'IVA', 'Ingresos Brutos', 'Sueldos y personal', 'Documentación', 'Honorarios y pagos',
      'Servicios', 'Automatizaciones', 'Portal de clientes', 'Notificaciones',
      'Asistente del Estudio', 'Informes', 'Configuración',
    ]) {
      await user.click(within(navigation).getByRole('link', { name: new RegExp(label) }))
      expect(within(navigation).getByRole('link', { name: new RegExp(label) })).toHaveClass('is-active')
      if (label === 'Clientes') {
        expect(await screen.findByText(/Todavía no hay clientes registrados/)).toBeInTheDocument()
      } else if (['Consultas', 'Agenda y turnos', 'Trabajos y trámites', 'Vencimientos', 'Notificaciones'].includes(label)) {
        if (label !== 'Notificaciones') {
          expect(await screen.findByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
        } else {
          expect(await screen.findByLabelText('Notificaciones')).toBeInTheDocument()
        }
      } else {
        expect(await screen.findByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
        if (label === 'Portal de clientes') {
          expect(screen.getByText(/todavía no se consultan ni guardan/)).toBeInTheDocument()
        }
      }
    }

    expect(fetch.mock.calls.map((call) => call[0])).toEqual([
      '/api/admin/services',
      '/api/admin/calendar/notifications',
    ])
    expect(mocks.getAdminClients).toHaveBeenCalledWith(1, 50, expect.any(Function))
    expect(mocks.getAdminInquiries).toHaveBeenCalled()
    expect(mocks.getCalendarEvents).toHaveBeenCalled()
    expect(mocks.getCalendarClientOptions).toHaveBeenCalled()
    expect(mocks.getExtendedAdminResource).toHaveBeenCalled()
  }, 30_000)

  it('clears only legacy demo storage and presents the backend empty state', async () => {
    const legacyKey = 'yanina-spataro-admin-demo-v1'
    window.localStorage.setItem(legacyKey, JSON.stringify({ clients: [{ name: 'Dato de prueba' }] }))
    window.localStorage.setItem('another-app-setting', 'preservar')

    renderDemo('/admin/demo/clients')

    expect(await screen.findByText(/Todavía no hay clientes registrados/)).toBeInTheDocument()
    expect(window.localStorage.getItem(legacyKey)).toBeNull()
    expect(window.localStorage.getItem('another-app-setting')).toBe('preservar')
    expect(screen.queryByText('Dato de prueba')).not.toBeInTheDocument()
  })

  it('shares the persisted theme selector across the administrative demo', async () => {
    const user = userEvent.setup()
    renderDemo('/admin/demo')

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('yanina-spataro-theme')).toBe('light')

    await user.click(screen.getByRole('button', { name: 'Cambiar a modo oscuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('yanina-spataro-theme')).toBe('dark')
  })

  it('keeps the portal preparation-only while extended modules use real API calls', async () => {
    const fetch = vi.spyOn(window, 'fetch')
    renderDemo('/admin/demo/portal')

    expect(await screen.findByRole('heading', { name: 'Portal de clientes', level: 1 })).toBeInTheDocument()

    expect(screen.getByText(/todavía no se consultan ni guardan/)).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('yanina-spataro-admin-demo-v1')).toBeNull()
  })

  it('updates a work item through the protected API and confirms only the returned operation', async () => {
    const user = userEvent.setup()
    const workItem = {
      id: '36a205f9-6d3e-4e51-95be-c58a3b8bb1b6',
      title: 'Presentación mensual',
      workType: 'Impuestos',
      responsible: 'Yanina',
      startedOn: null,
      dueOn: null,
      status: 'pending',
      priority: 'normal',
      observations: '',
      clientId: null,
    }
    mocks.getExtendedAdminResource.mockResolvedValue({ data: [workItem] })
    renderDemo('/admin/demo')

    await user.click(within(screen.getByRole('navigation', { name: 'Secciones de demostración' }))
      .getByRole('link', { name: /Trabajos y trámites/ }))
    await user.click(await screen.findByRole('button', { name: 'Editar' }))
    const title = screen.getByRole('textbox', { name: /Trabajo o trámite/ })
    await user.clear(title)
    await user.type(title, 'Liquidación mensual')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('status')).toHaveTextContent('El servidor confirmó la modificación.')
    expect(mocks.updateExtendedAdminResource).toHaveBeenCalledWith(
      'work-items',
      workItem.id,
      expect.objectContaining({ title: 'Liquidación mensual', clientId: null }),
      expect.any(Function),
    )
  })

  it('distinguishes a backend failure from a valid empty result', async () => {
    mocks.getExtendedAdminResource.mockRejectedValue(new Error('request failed'))
    renderDemo('/admin/demo/settings')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos.')
    expect(screen.queryByText('No hay registros cargados')).not.toBeInTheDocument()
  })
})
