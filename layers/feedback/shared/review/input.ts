import { fields, validVersion, validateBody, type Validation } from '../input.ts'
export type OfficialResponseInput = { body: string; version: number }

export function validateOfficialResponseInput(input: unknown): Validation<OfficialResponseInput> {
  const value = fields(input, ['body', 'version'])
  if (!value || !validVersion(value.version))
    return { success: false, fieldErrors: { form: 'A valid review version is required.' } }
  const body = validateBody(value.body)
  if (!body.success) return body
  return {
    success: true,
    data: {
      body: body.data.body,
      version: value.version,
    },
  }
}
