export function positiveInteger(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback)
  if (!Number.isSafeInteger(value) || value < 1 || value > 86400)
    throw new Error(`${name} must be an integer between 1 and 86400.`)
  return value
}
