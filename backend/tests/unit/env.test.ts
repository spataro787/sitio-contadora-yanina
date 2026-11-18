import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('dotenv', () => ({
  default: { config: vi.fn() },
}))

afterEach(() => {
  vi.resetModules()
  vi.unstubAllEnvs()
})

describe('environment configuration', () => {
  it('requires NODE_ENV instead of defaulting to development', async () => {
    vi.stubEnv('NODE_ENV', undefined)
    vi.stubEnv('DATABASE_URL', 'postgresql://127.0.0.1:1/test')
    vi.stubEnv('SESSION_SECRET', 'synthetic-test-secret-that-is-long-enough')
    vi.stubEnv('FRONTEND_URL', 'http://localhost:5173')

    await expect(import('../../src/config/env.js'))
      .rejects.toThrow(/NODE_ENV/)
  }, 15_000)

  it('enables Secure for the administrative cookie in production', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DATABASE_URL', 'postgresql://127.0.0.1:1/test')
    vi.stubEnv('SESSION_SECRET', 'synthetic-test-secret-that-is-long-enough')
    vi.stubEnv('FRONTEND_URL', 'https://example.test')

    const { adminSessionCookieOptions } = await import('../../src/config/authCookie.js')

    expect(adminSessionCookieOptions.secure).toBe(true)
  })
})
