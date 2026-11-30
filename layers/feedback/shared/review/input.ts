import { fields, validateBody, type Validation } from '../input.ts'
export type OfficialResponseInput = { body: string }

export function validateOfficialResponseInput(input: unknown): Validation<OfficialResponseInput> {
  const value = fields(input, ['body'])
  if (!value)
    return { success: false, fieldErrors: { form: 'The response contains unexpected fields.' } }
  return validateBody(value.body)
}
