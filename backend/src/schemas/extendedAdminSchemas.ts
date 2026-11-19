import { z } from 'zod'

export const uuidParamSchema = z.object({ id: z.string().uuid() }).strict()
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict()

export const workItemSchema = z.object({
  clientId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(180),
  workType: z.string().trim().max(120).default(''),
  responsible: z.string().trim().max(180).default(''),
  startedOn: z.string().date().nullable().optional(),
  dueOn: z.string().date().nullable().optional(),
  status: z.enum(['pending','in_progress','waiting','completed','cancelled']).default('pending'),
  priority: z.enum(['low','normal','high','urgent']).default('normal'),
  observations: z.string().trim().max(5000).default(''),
}).strict()
export const workItemPatchSchema = workItemSchema.partial()

export const taxLiquidationSchema = z.object({
  clientId: z.string().uuid(),
  taxType: z.enum(['IVA','Ingresos Brutos']),
  period: z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/),
  jurisdiction: z.string().trim().max(120).nullable().optional(),
  purchases: z.number().finite().nullable().optional(),
  sales: z.number().finite().nullable().optional(),
  fiscalDebit: z.number().finite().nullable().optional(),
  fiscalCredit: z.number().finite().nullable().optional(),
  advancePayment: z.number().finite().nullable().optional(),
  taxableBase: z.number().finite().nullable().optional(),
  balance: z.number().finite().nullable().optional(),
  status: z.enum(['draft','calculated','review','approved','presented','cancelled']).default('draft'),
  presentedOn: z.string().date().nullable().optional(),
  observations: z.string().trim().max(5000).default(''),
}).strict()
export const taxLiquidationPatchSchema = taxLiquidationSchema.partial()

export const payrollEmployeeSchema = z.object({
  employerClientId: z.string().uuid(),
  employeeName: z.string().trim().min(1).max(180),
  position: z.string().trim().max(180).default(''),
  category: z.string().trim().max(180).default(''),
  agreement: z.string().trim().max(180).default(''),
  startDate: z.string().date().nullable().optional(),
  status: z.enum(['active','inactive']).default('active'),
  observations: z.string().trim().max(5000).default(''),
}).strict()
export const payrollEmployeePatchSchema = payrollEmployeeSchema.partial()

export const clientDocumentSchema = z.object({
  clientId: z.string().uuid(),
  title: z.string().trim().min(1).max(180),
  category: z.string().trim().max(120).default(''),
  period: z.string().trim().max(40).nullable().optional(),
  receivedOn: z.string().date().nullable().optional(),
  status: z.enum(['pending','received','review','approved','rejected']).default('pending'),
  storageKey: z.string().trim().max(500).nullable().optional(),
  mimeType: z.string().trim().max(120).nullable().optional(),
  sizeBytes: z.number().int().nonnegative().nullable().optional(),
  observations: z.string().trim().max(5000).default(''),
}).strict()
export const clientDocumentPatchSchema = clientDocumentSchema.partial()

export const feeMovementSchema = z.object({
  clientId: z.string().uuid(),
  concept: z.string().trim().min(1).max(180),
  movementType: z.enum(['charge','payment','credit','adjustment']),
  amount: z.number().finite().nonnegative(),
  movementOn: z.string().date(),
  period: z.string().trim().max(40).nullable().optional(),
  status: z.enum(['pending','paid','cancelled','partially_paid']).default('pending'),
  receiptReference: z.string().trim().max(180).nullable().optional(),
  observations: z.string().trim().max(5000).default(''),
}).strict()
export const feeMovementPatchSchema = feeMovementSchema.partial()

export const automationRuleSchema = z.object({
  name: z.string().trim().min(1).max(180),
  triggerType: z.string().trim().min(1).max(180),
  actionType: z.string().trim().min(1).max(180),
  frequency: z.string().trim().max(180).default('once'),
  active: z.boolean().default(false),
  configuration: z.record(z.string(), z.unknown()).default({}),
}).strict()
export const automationRulePatchSchema = automationRuleSchema.partial()

export const settingSchema = z.object({
  key: z.string().trim().min(1).max(180),
  value: z.unknown(),
}).strict()

export const assistantPromptSchema = z.object({
  prompt: z.string().trim().min(1).max(5000),
}).strict()
