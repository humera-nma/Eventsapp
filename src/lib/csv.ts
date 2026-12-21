/** Builds a CSV string with a header row. Quotes values containing , " or newlines. */
export function toCsv<T extends object>(rows: T[], columns: (keyof T & string)[]): string {
  const escape = (v: unknown): string => {
    if (v == null) return ''
    const s = Array.isArray(v) ? v.join(', ') : String(v)
    // Guard against spreadsheet formula injection.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  const lines = [columns.join(','), ...rows.map((r) => columns.map((c) => escape(r[c])).join(','))]
  return lines.join('\r\n') + '\r\n'
}

/** Pulls every email address out of an uploaded CSV/text file, lower-cased and de-duplicated. */
export function extractEmails(text: string): string[] {
  const found = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []
  return [...new Set(found.map((e) => e.toLowerCase()))]
}
