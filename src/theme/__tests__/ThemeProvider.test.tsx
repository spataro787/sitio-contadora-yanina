import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider } from '../ThemeProvider'
import { ThemeToggle } from '../../components/ThemeToggle'

afterEach(cleanup)

describe('shared theme preference', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.dataset.theme = ''
  })

  it('switches themes and persists the shared preference', async () => {
    const user = userEvent.setup()
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>)

    expect(document.documentElement.dataset.theme).toBe('dark')
    await user.click(screen.getByRole('button', { name: 'Cambiar a modo claro' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('yanina-spataro-theme')).toBe('light')
  })

  it('restores a previously selected theme', () => {
    window.localStorage.setItem('yanina-spataro-theme', 'light')
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>)

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(screen.getByRole('button', { name: 'Cambiar a modo oscuro' })).toBeInTheDocument()
  })
})
