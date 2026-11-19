import { pool } from '../config/database.js'

export type CrudInput = Record<string, unknown>

async function updateById(
  table: string,
  id: string,
  input: CrudInput,
  columns: Record<string, string>,
) {
  const entries = Object.entries(columns).filter(([field]) =>
    Object.prototype.hasOwnProperty.call(input, field))
  if (entries.length === 0) return true

  const assignments = entries.map(([, column], index) => `${column}=$${index + 2}`)
  const values = entries.map(([field]) => input[field])
  const result = await pool.query(
    `UPDATE ${table} SET ${assignments.join(', ')} WHERE id=$1 RETURNING id`,
    [id, ...values],
  )
  return result.rowCount === 1
}

async function listTable(table: string, projection: string, limit: number, offset: number, orderBy = 'created_at DESC') {
  const result = await pool.query(
    `SELECT ${projection} FROM ${table} ORDER BY ${orderBy}, id LIMIT $1 OFFSET $2`,
    [limit, offset],
  )
  return result.rows
}

export async function listWorkItems(limit: number, offset: number) {
  return listTable('work_items',
    `id, client_id AS "clientId", title, work_type AS "workType", responsible,
     started_on AS "startedOn", due_on AS "dueOn", status, priority, observations,
     created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"`,
    limit, offset)
}

export async function createWorkItem(input: CrudInput, adminUserId: string) {
  const result = await pool.query(`
    INSERT INTO work_items
      (client_id,title,work_type,responsible,started_on,due_on,status,priority,observations,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING id`,
  [input.clientId ?? null, input.title, input.workType, input.responsible, input.startedOn ?? null,
   input.dueOn ?? null, input.status, input.priority, input.observations, adminUserId])
  return findWorkItem(result.rows[0].id)
}

export async function findWorkItem(id: string) {
  const result = await pool.query(`SELECT id, client_id AS "clientId", title, work_type AS "workType",
    responsible, started_on AS "startedOn", due_on AS "dueOn", status, priority, observations,
    created_by AS "createdBy", created_at AS "createdAt", updated_at AS "updatedAt"
    FROM work_items WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function updateWorkItem(id: string, input: CrudInput, adminUserId: string) {
  const columns = {
    clientId: 'client_id',
    title: 'title',
    workType: 'work_type',
    responsible: 'responsible',
    startedOn: 'started_on',
    dueOn: 'due_on',
    status: 'status',
    priority: 'priority',
    observations: 'observations',
  }
  const entries = Object.entries(columns).filter(([field]) =>
    Object.prototype.hasOwnProperty.call(input, field))
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const current = await client.query(
      'SELECT id, client_id AS "clientId", title, work_type AS "workType", responsible, started_on AS "startedOn", due_on AS "dueOn", status, priority, observations FROM work_items WHERE id=$1 FOR UPDATE',
      [id],
    )
    if (!current.rows[0]) {
      await client.query('COMMIT')
      return null
    }

    if (entries.length > 0) {
      const previousValues: CrudInput = {}
      const newValues: CrudInput = {}
      entries.forEach(([field]) => {
        previousValues[field] = current.rows[0][field]
        newValues[field] = input[field]
      })
      const assignments = entries.map(([, column], index) => `${column}=$${index + 2}`)
      const values = entries.map(([field]) => input[field])
      await client.query(
        `UPDATE work_items SET ${assignments.join(', ')} WHERE id=$1`,
        [id, ...values],
      )
      await client.query(
        `INSERT INTO work_item_history(work_item_id, changed_by, previous_values, new_values)
         VALUES ($1,$2,$3::jsonb,$4::jsonb)`,
        [id, adminUserId, JSON.stringify(previousValues), JSON.stringify(newValues)],
      )
    }

    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
  return findWorkItem(id)
}

export async function deleteWorkItem(id: string) {
  const result = await pool.query('DELETE FROM work_items WHERE id=$1 RETURNING id', [id])
  return result.rowCount === 1
}

export async function listTaxLiquidations(limit: number, offset: number) {
  return listTable('tax_liquidations',
    `id, client_id AS "clientId", tax_type AS "taxType", period, jurisdiction,
     purchases,sales,fiscal_debit AS "fiscalDebit",fiscal_credit AS "fiscalCredit",
     advance_payment AS "advancePayment",taxable_base AS "taxableBase",balance,status,
     presented_on AS "presentedOn",observations,created_at AS "createdAt",updated_at AS "updatedAt"`,
    limit, offset)
}

export async function upsertTaxLiquidation(input: CrudInput, adminUserId: string) {
  const result = await pool.query(`
    INSERT INTO tax_liquidations
      (client_id,tax_type,period,jurisdiction,purchases,sales,fiscal_debit,fiscal_credit,
       advance_payment,taxable_base,balance,status,presented_on,observations,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
    ON CONFLICT (client_id,tax_type,period,(COALESCE(jurisdiction,''))) DO UPDATE SET
      purchases=EXCLUDED.purchases,sales=EXCLUDED.sales,fiscal_debit=EXCLUDED.fiscal_debit,
      fiscal_credit=EXCLUDED.fiscal_credit,advance_payment=EXCLUDED.advance_payment,
      taxable_base=EXCLUDED.taxable_base,balance=EXCLUDED.balance,status=EXCLUDED.status,
      presented_on=EXCLUDED.presented_on,observations=EXCLUDED.observations
    RETURNING id`,
  [input.clientId,input.taxType,input.period,input.jurisdiction ?? null,input.purchases ?? null,
   input.sales ?? null,input.fiscalDebit ?? null,input.fiscalCredit ?? null,input.advancePayment ?? null,
   input.taxableBase ?? null,input.balance ?? null,input.status,input.presentedOn ?? null,
   input.observations,adminUserId])
  const found = await pool.query(`SELECT id,client_id AS "clientId",tax_type AS "taxType",period,
    jurisdiction,purchases,sales,fiscal_debit AS "fiscalDebit",fiscal_credit AS "fiscalCredit",
    advance_payment AS "advancePayment",taxable_base AS "taxableBase",balance,status,
    presented_on AS "presentedOn",observations,created_at AS "createdAt",updated_at AS "updatedAt"
    FROM tax_liquidations WHERE id=$1`, [result.rows[0].id])
  return found.rows[0]
}

export async function updateTaxLiquidation(id: string, input: CrudInput) {
  const updated = await updateById('tax_liquidations', id, input, {
    clientId: 'client_id', taxType: 'tax_type', period: 'period', jurisdiction: 'jurisdiction',
    purchases: 'purchases', sales: 'sales', fiscalDebit: 'fiscal_debit',
    fiscalCredit: 'fiscal_credit', advancePayment: 'advance_payment',
    taxableBase: 'taxable_base', balance: 'balance', status: 'status',
    presentedOn: 'presented_on', observations: 'observations',
  })
  if (!updated) return null
  const result = await pool.query(`SELECT id,client_id AS "clientId",tax_type AS "taxType",period,
    jurisdiction,purchases,sales,fiscal_debit AS "fiscalDebit",fiscal_credit AS "fiscalCredit",
    advance_payment AS "advancePayment",taxable_base AS "taxableBase",balance,status,
    presented_on AS "presentedOn",observations,created_at AS "createdAt",updated_at AS "updatedAt"
    FROM tax_liquidations WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function listPayrollEmployees(limit: number, offset: number) {
  return listTable('payroll_employees',
    `id,employer_client_id AS "employerClientId",employee_name AS "employeeName",position,category,
     agreement,start_date AS "startDate",status,observations,created_at AS "createdAt",updated_at AS "updatedAt"`,
    limit, offset)
}

export async function createPayrollEmployee(input: CrudInput) {
  const result = await pool.query(`INSERT INTO payroll_employees
    (employer_client_id,employee_name,position,category,agreement,start_date,status,observations)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
  [input.employerClientId,input.employeeName,input.position,input.category,input.agreement,
   input.startDate ?? null,input.status,input.observations])
  const found = await pool.query(`SELECT id,employer_client_id AS "employerClientId",
    employee_name AS "employeeName",position,category,agreement,start_date AS "startDate",status,
    observations,created_at AS "createdAt",updated_at AS "updatedAt"
    FROM payroll_employees WHERE id=$1`, [result.rows[0].id])
  return found.rows[0]
}

export async function updatePayrollEmployee(id: string, input: CrudInput) {
  const updated = await updateById('payroll_employees', id, input, {
    employerClientId: 'employer_client_id', employeeName: 'employee_name', position: 'position',
    category: 'category', agreement: 'agreement', startDate: 'start_date',
    status: 'status', observations: 'observations',
  })
  if (!updated) return null
  const result = await pool.query(`SELECT id,employer_client_id AS "employerClientId",
    employee_name AS "employeeName",position,category,agreement,start_date AS "startDate",status,
    observations,created_at AS "createdAt",updated_at AS "updatedAt"
    FROM payroll_employees WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function listDocuments(limit: number, offset: number) {
  return listTable('client_documents',
    `id,client_id AS "clientId",title,category,period,received_on AS "receivedOn",status,
     storage_key AS "storageKey",mime_type AS "mimeType",size_bytes AS "sizeBytes",observations,
     created_at AS "createdAt",updated_at AS "updatedAt"`,
    limit, offset)
}

export async function createDocument(input: CrudInput, adminUserId: string) {
  const result = await pool.query(`INSERT INTO client_documents
    (client_id,title,category,period,received_on,status,storage_key,mime_type,size_bytes,observations,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
  [input.clientId,input.title,input.category,input.period ?? null,input.receivedOn ?? null,input.status,
   input.storageKey ?? null,input.mimeType ?? null,input.sizeBytes ?? null,input.observations,adminUserId])
  return getDocument(result.rows[0].id)
}

export async function getDocument(id: string) {
  const result = await pool.query(`SELECT id,client_id AS "clientId",title,category,period,
    received_on AS "receivedOn",status,storage_key AS "storageKey",mime_type AS "mimeType",
    size_bytes AS "sizeBytes",observations,created_at AS "createdAt",updated_at AS "updatedAt"
    FROM client_documents WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function updateDocument(id: string, input: CrudInput) {
  const updated = await updateById('client_documents', id, input, {
    clientId: 'client_id', title: 'title', category: 'category', period: 'period',
    receivedOn: 'received_on', status: 'status', storageKey: 'storage_key',
    mimeType: 'mime_type', sizeBytes: 'size_bytes', observations: 'observations',
  })
  return updated ? getDocument(id) : null
}

export async function listFees(limit: number, offset: number) {
  return listTable('fee_movements',
    `id,client_id AS "clientId",concept,movement_type AS "movementType",amount,
     movement_on AS "movementOn",period,status,receipt_reference AS "receiptReference",observations,
     created_at AS "createdAt",updated_at AS "updatedAt"`,
    limit, offset)
}

export async function createFeeMovement(input: CrudInput, adminUserId: string) {
  const result = await pool.query(`INSERT INTO fee_movements
    (client_id,concept,movement_type,amount,movement_on,period,status,receipt_reference,observations,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
  [input.clientId,input.concept,input.movementType,input.amount,input.movementOn,input.period ?? null,
   input.status,input.receiptReference ?? null,input.observations,adminUserId])
  const found = await pool.query(`SELECT id,client_id AS "clientId",concept,movement_type AS "movementType",
    amount,movement_on AS "movementOn",period,status,receipt_reference AS "receiptReference",
    observations,created_at AS "createdAt",updated_at AS "updatedAt" FROM fee_movements WHERE id=$1`,
  [result.rows[0].id])
  return found.rows[0]
}

export async function updateFeeMovement(id: string, input: CrudInput) {
  const updated = await updateById('fee_movements', id, input, {
    clientId: 'client_id', concept: 'concept', movementType: 'movement_type',
    amount: 'amount', movementOn: 'movement_on', period: 'period', status: 'status',
    receiptReference: 'receipt_reference', observations: 'observations',
  })
  if (!updated) return null
  const result = await pool.query(`SELECT id,client_id AS "clientId",concept,
    movement_type AS "movementType",amount,movement_on AS "movementOn",period,status,
    receipt_reference AS "receiptReference",observations,created_at AS "createdAt",
    updated_at AS "updatedAt" FROM fee_movements WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function listAutomationRules(limit: number, offset: number) {
  return listTable('automation_rules',
    `id,name,trigger_type AS "triggerType",action_type AS "actionType",frequency,active,
     configuration,last_error AS "lastError",last_executed_at AS "lastExecutedAt",
     created_at AS "createdAt",updated_at AS "updatedAt"`,
    limit, offset)
}

export async function upsertAutomationRule(input: CrudInput, adminUserId: string) {
  const result = await pool.query(`INSERT INTO automation_rules
    (name,trigger_type,action_type,frequency,active,configuration,created_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
  [input.name,input.triggerType,input.actionType,input.frequency,input.active,input.configuration,adminUserId])
  const found = await pool.query(`SELECT id,name,trigger_type AS "triggerType",
    action_type AS "actionType",frequency,active,configuration,last_error AS "lastError",
    last_executed_at AS "lastExecutedAt",created_at AS "createdAt",updated_at AS "updatedAt"
    FROM automation_rules WHERE id=$1`, [result.rows[0].id])
  return found.rows[0]
}

export async function updateAutomationRule(id: string, input: CrudInput) {
  const updated = await updateById('automation_rules', id, input, {
    name: 'name', triggerType: 'trigger_type', actionType: 'action_type',
    frequency: 'frequency', active: 'active', configuration: 'configuration',
  })
  if (!updated) return null
  const result = await pool.query(`SELECT id,name,trigger_type AS "triggerType",
    action_type AS "actionType",frequency,active,configuration,last_error AS "lastError",
    last_executed_at AS "lastExecutedAt",created_at AS "createdAt",updated_at AS "updatedAt"
    FROM automation_rules WHERE id=$1`, [id])
  return result.rows[0] ?? null
}

export async function listSettings() {
  const result = await pool.query(`SELECT key,value,updated_at AS "updatedAt" FROM system_settings ORDER BY key`)
  return result.rows
}

export async function upsertSetting(key: string, value: unknown, adminUserId: string) {
  const result = await pool.query(`INSERT INTO system_settings(key,value,updated_by)
    VALUES ($1,$2,$3)
    ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value,updated_by=EXCLUDED.updated_by,updated_at=NOW()
    RETURNING key,value,updated_at AS "updatedAt"`, [key, JSON.stringify(value), adminUserId])
  return result.rows[0]
}

export async function listAssistantInteractions(adminUserId: string, limit: number, offset: number) {
  const result = await pool.query(`SELECT id,prompt,response,source_summary AS "sourceSummary",
    provider,created_at AS "createdAt" FROM assistant_interactions
    WHERE admin_user_id=$1 ORDER BY created_at DESC,id LIMIT $2 OFFSET $3`,
  [adminUserId, limit, offset])
  return result.rows
}

export async function createAssistantInteraction(adminUserId: string, prompt: string) {
  const result = await pool.query(`INSERT INTO assistant_interactions
    (admin_user_id,prompt,response,source_summary,provider)
    VALUES ($1,$2,NULL,NULL,NULL) RETURNING id,prompt,response,source_summary AS "sourceSummary",
      provider,created_at AS "createdAt"`,
  [adminUserId,prompt])
  return result.rows[0]
}

export async function getReportSummary() {
  const result = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM clients) AS "clients",
      (SELECT count(*)::int FROM inquiries) AS "inquiries",
      (SELECT count(*)::int FROM work_items) AS "workItems",
      (SELECT count(*)::int FROM tax_liquidations) AS "liquidations",
      (SELECT count(*)::int FROM client_documents) AS "documents",
      (SELECT count(*)::int FROM fee_movements) AS "feeMovements",
      (SELECT count(*)::int FROM fee_movements WHERE status='pending') AS "pendingPayments",
      (SELECT count(*)::int FROM calendar_events WHERE status='pending') AS "pendingEvents"`)
  return result.rows[0]
}
