import { describe, expect, it } from 'vitest'
import { ageFrom, formatPence, londonLocalToUtcIso, parsePounds } from './format'

describe('formatPence', () => {
  it('formats pence as pounds', () => {
    expect(formatPence(3500)).toBe('£35.00')
    expect(formatPence(0)).toBe('£0.00')
  })
})

describe('parsePounds', () => {
  it('accepts common inputs', () => {
    expect(parsePounds('35')).toBe(3500)
    expect(parsePounds('£35.50')).toBe(3550)
    expect(parsePounds(' 1,200 ')).toBe(120000)
  })
  it('rejects bad input', () => {
    expect(parsePounds('abc')).toBeNull()
    expect(parsePounds('35.555')).toBeNull()
    expect(parsePounds('-5')).toBeNull()
  })
})

describe('ageFrom', () => {
  const on = new Date(Date.UTC(2027, 0, 24))
  it('counts whole years', () => {
    expect(ageFrom('1995-01-24', on)).toBe(32)
    expect(ageFrom('1995-01-25', on)).toBe(31)
  })
  it('handles missing values', () => {
    expect(ageFrom(null, on)).toBeNull()
  })
})

describe('londonLocalToUtcIso', () => {
  it('treats winter times as GMT', () => {
    expect(londonLocalToUtcIso('2027-01-24T19:00')).toBe('2027-01-24T19:00:00.000Z')
  })
  it('treats summer times as BST', () => {
    expect(londonLocalToUtcIso('2027-07-10T19:00')).toBe('2027-07-10T18:00:00.000Z')
  })
})
