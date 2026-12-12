import { z } from 'zod'
import { transaction } from '../../shared/db.ts'
import { conflict, handle, notFound, parseBody } from '../../shared/http.ts'

const Body = z.object({
  paperId: z.string().startsWith('pp_'),
})

export interface ClosePaperResponse {
  paperId: string
  closedAt: Date
}

// JE-10: only once every assigned review is Completed. Closing removes the paper
// from its issue and deletes its assignments; their answers go with them (ON DELETE CASCADE).
export const handler = handle(async (event): Promise<ClosePaperResponse> => {
  const { paperId } = parseBody(event, Body)

  return transaction(async (client) => {
    const paper = await client.query(
      `SELECT 1 FROM paper
       WHERE paper_id = $1 AND withdrawn_at IS NULL AND closed_at IS NULL
       FOR UPDATE`,
      [paperId],
    )
    if (!paper.rows[0]) throw notFound('Paper not found.')

    const { rows: counts } = await client.query<{ total: number; completed: number }>(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE status = 'Completed')::int AS completed
       FROM assignment WHERE paper_id = $1`,
      [paperId],
    )
    const { total, completed } = counts[0]
    if (total === 0 || completed !== total) {
      throw conflict('REVIEWS_INCOMPLETE', 'All reviews must be completed first.')
    }

    await client.query(`DELETE FROM assignment WHERE paper_id = $1`, [paperId])
    const { rows } = await client.query<{ paper_id: string; closed_at: Date }>(
      `UPDATE paper SET closed_at = now() WHERE paper_id = $1 RETURNING paper_id, closed_at`,
      [paperId],
    )
    return { paperId: rows[0].paper_id, closedAt: rows[0].closed_at }
  })
})
