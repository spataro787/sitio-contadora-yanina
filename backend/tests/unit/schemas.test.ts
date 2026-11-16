import { describe, expect, it } from 'vitest'
import { loginSchema } from '../../src/schemas/authSchemas.js'
import { clientIdSchema } from '../../src/schemas/clientSchemas.js'
import {
  createInquirySchema,
  inquiryIdSchema,
  inquiryStatusSchema,
} from '../../src/schemas/inquirySchemas.js'
import { createInquiryNoteSchema } from '../../src/schemas/noteSchemas.js'
import {
  createServiceSchema,
  serviceIdSchema,
  updateServiceActiveSchema,
  updateServiceSchema,
} from '../../src/schemas/serviceSchemas.js'

const validInquiry = {
  name: '  Ana Pérez  ',
  email: '  ANA@example.com ',
  phone: '351 1234567',
  subject: 'Consulta impositiva',
  message: 'Necesito asesoramiento para mi actividad.',
}

describe('loginSchema', () => {
  it('accepts a valid email and normalizes its whitespace and case', () => {
    expect(loginSchema.parse({ email: '  ANA@example.com ', password: 'pass' })).toEqual({
      email: 'ana@example.com',
      password: 'pass',
    })
  })

  it.each([
    ['malformed email', { email: 'not-an-email', password: 'pass' }],
    ['missing email', { password: 'pass' }],
    ['missing password', { email: 'ana@example.com' }],
    ['empty password', { email: 'ana@example.com', password: '' }],
    ['password above the maximum length', { email: 'ana@example.com', password: 'p'.repeat(257) }],
    ['non-string credentials', { email: 123, password: true }],
  ])('rejects %s', (_description, input) => {
    expect(loginSchema.safeParse(input).success).toBe(false)
  })
})

describe('createInquirySchema', () => {
  it('accepts required fields and normalizes name and email', () => {
    const result = createInquirySchema.parse(validInquiry)
    expect(result.name).toBe('Ana Pérez')
    expect(result.email).toBe('ana@example.com')
  })

  it('accepts a valid optional service UUID', () => {
    expect(createInquirySchema.safeParse({
      ...validInquiry,
      serviceId: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
    }).success).toBe(true)
  })

  it.each(['name', 'email', 'phone', 'subject', 'message'] as const)(
    'rejects a missing required field: %s',
    (field) => {
      const input = { ...validInquiry }
      delete input[field]
      expect(createInquirySchema.safeParse(input).success).toBe(false)
    },
  )

  it.each([
    ['invalid email', { email: 'invalid' }],
    ['name below minimum', { name: 'A' }],
    ['name above maximum', { name: 'n'.repeat(121) }],
    ['phone below minimum', { phone: '123456' }],
    ['phone above maximum', { phone: '1'.repeat(31) }],
    ['subject below minimum', { subject: 'ab' }],
    ['subject above maximum', { subject: 's'.repeat(151) }],
    ['message below minimum', { message: 'short' }],
    ['message above maximum', { message: 'm'.repeat(5_001) }],
    ['invalid service identifier', { serviceId: 'not-a-uuid' }],
  ])('rejects %s', (_description, changes) => {
    expect(createInquirySchema.safeParse({ ...validInquiry, ...changes }).success).toBe(false)
  })
})

describe('inquiryStatusSchema', () => {
  it.each(['pending', 'in_progress', 'responded', 'closed'])(
    'accepts the status %s',
    (status) => {
      expect(inquiryStatusSchema.safeParse({ status }).success).toBe(true)
    },
  )

  it.each(['new', 'archived', '', null])('rejects unsupported status %s', (status) => {
    expect(inquiryStatusSchema.safeParse({ status }).success).toBe(false)
  })
})

describe('service schemas', () => {
  it('accepts a service and defaults an omitted description to empty', () => {
    expect(createServiceSchema.parse({ name: 'IVA' })).toEqual({ name: 'IVA', description: '' })
  })

  it('trims service fields', () => {
    expect(createServiceSchema.parse({ name: ' IVA ', description: '  Mensual  ' })).toEqual({
      name: 'IVA',
      description: 'Mensual',
    })
  })

  it.each([
    ['empty name', { name: '', description: '' }],
    ['whitespace-only name', { name: '   ', description: '' }],
    ['name above maximum', { name: 'n'.repeat(121), description: '' }],
    ['description above maximum', { name: 'IVA', description: 'd'.repeat(2_001) }],
    ['non-string description', { name: 'IVA', description: 4 }],
    ['unexpected field', { name: 'IVA', description: '', active: true }],
  ])('rejects %s', (_description, input) => {
    expect(createServiceSchema.safeParse(input).success).toBe(false)
  })

  it('accepts an update with at least one editable field', () => {
    expect(updateServiceSchema.safeParse({ description: 'Mensual' }).success).toBe(true)
  })

  it.each([
    ['empty update', {}],
    ['empty name', { name: '' }],
    ['unexpected field', { name: 'IVA', active: false }],
  ])('rejects %s', (_description, input) => {
    expect(updateServiceSchema.safeParse(input).success).toBe(false)
  })

  it.each([true, false])('accepts active=%s', (active) => {
    expect(updateServiceActiveSchema.safeParse({ active }).success).toBe(true)
  })

  it.each(['true', 1, null])('rejects non-boolean active value %s', (active) => {
    expect(updateServiceActiveSchema.safeParse({ active }).success).toBe(false)
  })
})

describe('administrative notes', () => {
  it('accepts and trims non-empty note content', () => {
    expect(createInquiryNoteSchema.parse({ note: '  Seguimiento realizado  ' })).toEqual({
      note: 'Seguimiento realizado',
    })
  })

  it.each([
    ['missing content', {}],
    ['empty content', { note: '' }],
    ['whitespace-only content', { note: '   ' }],
    ['content above maximum', { note: 'n'.repeat(5_001) }],
    ['non-string content', { note: 123 }],
  ])('rejects %s', (_description, input) => {
    expect(createInquiryNoteSchema.safeParse(input).success).toBe(false)
  })
})

describe('identifier schemas', () => {
  const validId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'

  it.each([
    ['inquiry', inquiryIdSchema],
    ['service', serviceIdSchema],
    ['client', clientIdSchema],
  ])('accepts a valid UUID for a %s', (_name, schema) => {
    expect(schema.safeParse({ id: validId }).success).toBe(true)
  })

  it.each([
    ['inquiry', inquiryIdSchema],
    ['service', serviceIdSchema],
    ['client', clientIdSchema],
  ])('rejects a malformed UUID for a %s', (_name, schema) => {
    expect(schema.safeParse({ id: 'invalid' }).success).toBe(false)
  })
})
