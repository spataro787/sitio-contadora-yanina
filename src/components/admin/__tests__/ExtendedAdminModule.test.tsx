import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../../theme/ThemeProvider'

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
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
    getCalendarClientOptions: mocks.getCalendarClientOptions,
    getExtendedAdminResource: mocks.getExtendedAdminResource,
    createExtendedAdminResource: mocks.createExtendedAdminResource,
    updateExtendedAdminResource: mocks.updateExtendedAdminResource,
  }
})

import { ExtendedAdminModule } from '../ExtendedAdminModule'

function renderModule(moduleKey: string, title: string) {
  return render(
    <ThemeProvider>
      <ExtendedAdminModule moduleKey={moduleKey} title={title} />
    </ThemeProvider>,
  )
}

afterEach(cleanup)

describe('ExtendedAdminModule', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.useAuth.mockReturnValue({ expireSession: vi.fn() })
    mocks.getCalendarClientOptions.mockResolvedValue([])
    mocks.getExtendedAdminResource.mockResolvedValue({ data: [] })
    mocks.createExtendedAdminResource.mockResolvedValue({})
    mocks.updateExtendedAdminResource.mockResolvedValue({})
  })

  it('updates records through the authenticated API client', async () => {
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
    renderModule('work', 'Trabajos y trámites')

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

  it('rejects invalid settings JSON without sending a request', async () => {
    const user = userEvent.setup()
    renderModule('settings', 'Configuración')

    await user.click(await screen.findByRole('button', { name: 'Guardar configuración' }))
    await user.type(screen.getByRole('textbox', { name: /Clave/ }), 'nombre')
    await user.type(screen.getByRole('textbox', { name: /Valor JSON/ }), 'texto inválido')
    await user.click(screen.getAllByRole('button', { name: 'Guardar configuración' })[1]!)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El valor de configuración debe ser JSON válido.',
    )
    expect(mocks.createExtendedAdminResource).not.toHaveBeenCalled()
  })

  it('reports backend errors instead of showing an empty result', async () => {
    mocks.getExtendedAdminResource.mockRejectedValue(new Error('request failed'))
    renderModule('settings', 'Configuración')

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los datos.')
    expect(screen.queryByText('No hay registros cargados')).not.toBeInTheDocument()
  })
})
