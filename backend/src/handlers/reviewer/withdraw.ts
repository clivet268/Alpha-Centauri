import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { handle, notFound, parseBody } from '../../shared/http.ts'

const Body = z.object({
  assignmentId: z.string().startsWith('as_'),
})

export interface DeleteReviewerResponse {
  assignmentId: string
}


export const handler = handle(async (event): Promise<DeleteReviewerResponse> => {

  const { assignmentId } = parseBody(event, Body)

  const { rows } = await query<{ assignment_id: string }>(
    `DELETE FROM assignment
         WHERE assignment_id = $1
         RETURNING assignment_id`,
        [assignmentId]
  )
  if (!rows[0]) throw notFound('Reviewer not found.')

  return { assignmentId: rows[0].assignment_id }
})