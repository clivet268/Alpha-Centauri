import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { conflict, handle, notFound, parseBody } from '../../shared/http.ts'

const Body = z.object({
  paperId: z.string().startsWith('pp_'),
  reviewerEmail: z.string().trim().min(1),
  deadline: z.string().min(1)
})

export interface AddReviewerResponse {
  assignmentId: string
}

export const handler = handle(async (event): Promise<AddReviewerResponse> => {

  console.log('Received event: ', event)
  const { paperId, reviewerEmail, deadline } = parseBody(event, Body)

  // Insert the assignment only if the paper exists and is not withdrawn or closed; a duplicate reviewer inserts nothing
  const { rows } = await query<{ assignment_id: string }>(
    `INSERT INTO assignment (paper_id, reviewer_email, deadline)
     SELECT paper_id, $2, $3
     FROM paper
     WHERE paper_id = $1 AND withdrawn_at IS NULL AND closed_at IS NULL
     ON CONFLICT (paper_id, reviewer_email) DO NOTHING
     RETURNING assignment_id`,
    [paperId, reviewerEmail, deadline],
  )

  if (rows[0]) {
    return { assignmentId: rows[0].assignment_id }
  }

  const paper = await query('SELECT 1 FROM paper WHERE paper_id = $1 AND withdrawn_at IS NULL AND closed_at IS NULL', [paperId])
  if (!paper.rows[0]) {
    throw notFound('Paper not found.')
  }

  throw conflict('REVIEWER_ALREADY_ASSIGNED', `Reviewer ${reviewerEmail} is already assigned to this paper.`)
})