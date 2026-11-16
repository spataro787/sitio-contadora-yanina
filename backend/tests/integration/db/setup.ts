import { afterAll, beforeAll, beforeEach, vi } from 'vitest'

vi.mock('../../../src/config/database.js', async () => {
  const { testPool } = await import('./testDatabase.js')
  return { pool: testPool }
})

import {
  assertTestDatabase,
  assertTestSchemaIsCurrent,
  clearTestData,
  closeTestPool,
} from './testDatabase.js'

beforeAll(async () => {
  await assertTestDatabase()
  await assertTestSchemaIsCurrent()
})

beforeEach(async () => {
  await clearTestData()
})

afterAll(async () => {
  await closeTestPool()
})
