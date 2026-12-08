import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { handle, notFound, parseBody } from '../../shared/http.ts'

const Body = z.object({
  paperId: z.string().startsWith('pp_'),
})

export interface DeletePaperResponse {
  paperId: string
}

export const handler = handle(async (event): Promise<DeletePaperResponse> => {



  const { paperId } = parseBody(event, Body)

  const { rows } = await query<{ paper_id: string }>(
    `DELETE FROM paper
     WHERE paper_id = $1
     RETURNING paper_id`,
    [paperId],
  )
  if (!rows[0]) throw notFound('Paper not found.')

  return { paperId: rows[0].paper_id }
})