import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminDemoPanel } from '../AdminDemoPanel'
import { ThemeProvider } from '../../../theme/ThemeProvider'

function renderDemo(route: string) {
  return render(<ThemeProvider><MemoryRouter initialEntries={[route]}><AdminDemoPanel /></MemoryRouter></ThemeProvider>)
}

afterEach(cleanup)

describe('AdminDemoPanel', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('navigates through every administrative section without making requests', async () => {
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
      expect(await screen.findByRole('heading', { name: label, level: 1 })).toBeInTheDocument()
      expect(screen.getByText(/no contiene datos de clientes/)).toBeInTheDocument()
    }

    expect(fetch).not.toHaveBeenCalled()
  }, 15_000)

  it('clears only the previous local demo storage and presents empty states', async () => {
    const legacyKey = 'yanina-spataro-admin-demo-v1'
    window.localStorage.setItem(legacyKey, JSON.stringify({ clients: [{ name: 'Dato de prueba' }] }))
    window.localStorage.setItem('another-app-setting', 'preservar')

    renderDemo('/admin/demo/clients')

    expect(await screen.findByText('Todavía no hay clientes registrados')).toBeInTheDocument()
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

  it('validates a local form and clearly states that it does not save', async () => {
    const user = userEvent.setup()
    const fetch = vi.spyOn(window, 'fetch')
    renderDemo('/admin/demo/clients')

    await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByRole('textbox', { name: /Nombre o razón social/ }), 'Cliente')
    await user.type(within(dialog).getByLabelText('Correo electrónico'), 'cliente@example.test')
    await user.click(within(dialog).getByRole('button', { name: 'Validar campos' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/no se envió ni se guardó información/)
    expect(fetch).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('yanina-spataro-admin-demo-v1')).toBeNull()
  })
})
