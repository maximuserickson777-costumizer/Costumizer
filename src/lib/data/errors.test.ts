import { describe, expect, it } from 'vitest'
import { isMissingSchemaError } from './errors'

describe('isMissingSchemaError', () => {
  it('detects missing table/column codes', () => {
    for (const code of ['PGRST205', '42P01', 'PGRST204', '42703']) {
      expect(isMissingSchemaError({ code })).toBe(true)
    }
  })
  it('detects by message', () => {
    expect(isMissingSchemaError({ message: 'relation "item_steps" does not exist' })).toBe(true)
    expect(isMissingSchemaError({ message: 'Could not find the table in the schema cache' })).toBe(true)
  })
  it('ignores other errors', () => {
    expect(isMissingSchemaError({ code: '23505', message: 'duplicate key' })).toBe(false)
    expect(isMissingSchemaError(null)).toBe(false)
    expect(isMissingSchemaError('boom')).toBe(false)
  })
})
