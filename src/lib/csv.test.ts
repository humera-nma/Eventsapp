import { describe, expect, it } from 'vitest'
import { extractEmails, toCsv } from './csv'

describe('toCsv', () => {
  it('writes a header and rows', () => {
    const csv = toCsv([{ email: 'a@b.com', tags: ['singles', 'games'] }], ['email', 'tags'])
    expect(csv).toBe('email,tags\r\na@b.com,"singles, games"\r\n')
  })
  it('escapes quotes and blocks formula injection', () => {
    const csv = toCsv([{ name: 'Say "hi"', note: '=HYPERLINK()' }], ['name', 'note'])
    expect(csv).toContain('"Say ""hi"""')
    expect(csv).toContain("'=HYPERLINK()")
  })
})

describe('extractEmails', () => {
  it('finds, lower-cases and de-duplicates addresses', () => {
    const text = 'Email,Reason\nSophie@Example.com,unsub\nsophie@example.com,dup\njames@example.co.uk,bounced'
    expect(extractEmails(text)).toEqual(['sophie@example.com', 'james@example.co.uk'])
  })
})
