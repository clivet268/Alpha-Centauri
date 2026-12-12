import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { badRequest, conflict, handle, notFound, parseBody } from '../../shared/http.ts'

const Body = z.object({
  paperId: z.string().startsWith('pp_'),
})

export interface WithdrawPaperResponse {
  paperId: string
  withdrawnAt: Date
}

export const handler = handle(async (event): Promise<WithdrawPaperResponse> => {
  const { paperId } = parseBody(event, Body)
  let rows: { paper_id: string; withdrawn_at: Date }[]

  try {
    const result = await query<{ paper_id: string; withdrawn_at: Date }>(
      `UPDATE paper
       SET withdrawn_at = now()
       WHERE paper_id = $1
         AND withdrawn_at IS NULL
         AND closed_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM assignment WHERE paper_id = $1) RETURNING paper_id, withdrawn_at`,
      [paperId],
    )
    rows = result.rows
  } catch (err: any) {
    if (err.code === '23505') {
      throw badRequest(
        'Cannot withdraw paper because active reviewers'
      )
    }
    throw err
  }

  if (rows[0]) return { paperId: rows[0].paper_id, withdrawnAt: rows[0].withdrawn_at }

  const paper = await query('SELECT 1 FROM paper WHERE paper_id = $1 AND withdrawn_at IS NULL AND closed_at IS NULL', [paperId])
  if (!paper.rows[0]) throw notFound('Paper not found.')

  throw conflict('REVIEWERS_ASSIGNED', 'Paper has reviewers assigned.')
})
