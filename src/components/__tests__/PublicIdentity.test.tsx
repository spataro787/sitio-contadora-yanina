import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { About } from '../About'
import { Header } from '../Header'
import { Hero } from '../Hero'
import { ThemeProvider } from '../../theme/ThemeProvider'

afterEach(cleanup)

beforeEach(() => {
  window.localStorage.clear()
})

describe('public page identity', () => {
  it('uses the requested hero message, one photo, and the shared theme selector', async () => {
    const user = userEvent.setup()
    const { container } = render(<ThemeProvider><Header /><main><Hero /><About /></main></ThemeProvider>)

    expect(screen.getByRole('heading', { name: 'Atención contable integral para personas y empresas.', level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole('img')).toHaveLength(1)
    expect(screen.queryByRole('link', { name: /novedades|consejos/i })).not.toBeInTheDocument()
    const headerToggle = container.querySelector('.site-header .theme-toggle')
    expect(headerToggle).not.toBeNull()
    await user.click(headerToggle!)
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
