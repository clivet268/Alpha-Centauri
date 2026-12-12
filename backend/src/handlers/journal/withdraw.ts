import { z } from 'zod'
import { transaction } from '../../shared/db.ts'
import {
  conflict,
  handle,
  invalidInput,
  notFound,
  parseBody,
} from '../../shared/http.ts'

// POST /journal/withdraw
// 200 { journalId, withdrawnAt } | 400 INVALID_INPUT | 404 NOT_FOUND | 409 REVIEWS_IN_PROGRESS

// Optional here only so a missing field produces "<field> is required."; checked by hand below.
const Body = z.object({
  journalId: z.string().optional(),
})

export interface WithdrawJournalResponse {
  journalId: string
  withdrawnAt: string
}

const JOURNAL_ID_RE = /^jr_[A-Za-z0-9]+$/

// AUTH PLACEHOLDER: same as dashboard. There is no session system yet, so any caller who
// knows the journalId can withdraw it. Next phase: require caller account_id = journal.editor_id.
export const handler = handle(async (event): Promise<WithdrawJournalResponse> => {
  const body = parseBody(event, Body)

  const journalId = (body.journalId ?? '').trim()
  if (!journalId) throw invalidInput('journalId is required.')
  if (!JOURNAL_ID_RE.test(journalId)) {
    throw invalidInput('journalId is not a valid journal ID.')
  }

  return transaction(async (client) => {
    const { rows } = await client.query<{ withdrawn_at: Date | null }>(
      `SELECT withdrawn_at FROM journal WHERE journal_id = $1 FOR UPDATE`,
      [journalId],
    )
    // Unknown and already-withdrawn journals look the same.
    if (!rows[0] || rows[0].withdrawn_at) throw notFound('Journal not found.')

    // A reviewer has started work (InProgress); withdrawing now would cut them off.
    // Closed papers have no assignments left and withdrawn papers never had any.
    const { rows: busy } = await client.query(
      `SELECT 1
         FROM assignment a
         JOIN paper p ON p.paper_id = a.paper_id
         JOIN issue i ON i.issue_id = p.issue_id
        WHERE i.journal_id = $1 AND a.status = 'InProgress'
        LIMIT 1`,
      [journalId],
    )
    if (busy[0]) {
      throw conflict('REVIEWS_IN_PROGRESS', 'Journal has reviews in progress.')
    }

    const { rows: withdrawn } = await client.query<{ withdrawn_at: string }>(
      `UPDATE journal SET withdrawn_at = now()
        WHERE journal_id = $1
        RETURNING to_char(withdrawn_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS withdrawn_at`,
      [journalId],
    )

    return { journalId, withdrawnAt: withdrawn[0].withdrawn_at }
  })
})
