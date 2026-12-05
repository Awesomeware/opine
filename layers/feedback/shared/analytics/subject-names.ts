// Use the same literal delimiter and whitespace alphabets in JavaScript and PostgreSQL.
export const subjectDelimiterPattern = '[/,;-]+'
export const subjectWhitespacePattern =
  '[\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+'

export function normalizeSubject(value: string) {
  return value.replace(new RegExp(subjectWhitespacePattern, 'g'), ' ').trim().toLowerCase()
}

/** Whitespace within a name is normalized, never used to separate names. */
export function splitSubjectNames(value: string): string[] {
  return [
    ...new Set(
      value.split(new RegExp(subjectDelimiterPattern, 'g')).map(normalizeSubject).filter(Boolean),
    ),
  ]
}
