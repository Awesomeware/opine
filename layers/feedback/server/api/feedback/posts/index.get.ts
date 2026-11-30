import { parseListInput } from '../../../common/list-input.ts'
import { listPosts } from '../../../posts/queries.ts'

export default defineEventHandler(async (event) => {
  const input = await getValidatedQuery(event, parseListInput)

  return listPosts(input)
})
