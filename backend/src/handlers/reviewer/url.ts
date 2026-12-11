import { randomInt } from 'node:crypto'
import { customAlphabet } from 'nanoid'
import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { conflict, handle, notFound, parseBody, type Event } from '../../shared/http.ts'
import { hashPassword } from '../../shared/password.ts'

const Body = z.object({
  assignmentId: z.string().startsWith('as_'),
})

export interface GenerateReviewUrlResponse {
  url: string
  pin: string
}

const newReviewToken = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 12)

function newPin(): string {
  return String(randomInt(1_000_000)).padStart(6, '0')
}

function reviewUrl(event: Event, token: string): string {
  const base = process.env.WEB_BASE_URL ?? event.headers?.origin ?? event.headers?.Origin ?? ''
  return `${base.replace(/\/+$/, '')}/r/${token}`
}

export const handler = handle(async (event): Promise<GenerateReviewUrlResponse> => {
  const { assignmentId } = parseBody(event, Body)

  const token = newReviewToken()
  const pin = newPin()

  const { rows } = await query<{ assignment_id: string }>(
    `UPDATE assignment a
        SET review_token = $2,
            pin_hash     = $3,
            status       = CASE WHEN a.status = 'Assigned' THEN 'UrlIssued'::assignment_status ELSE a.status END
       FROM paper p
      WHERE a.assignment_id = $1
        AND p.paper_id = a.paper_id
        AND a.status <> 'Completed'
        AND p.withdrawn_at IS NULL
        AND p.closed_at    IS NULL
      RETURNING a.assignment_id`,
    [assignmentId, token, await hashPassword(pin)],
  )
  if (rows[0]) return { url: reviewUrl(event, token), pin }

  const existing = await query<{ status: string }>(
    `SELECT a.status
       FROM assignment a JOIN paper p ON p.paper_id = a.paper_id
      WHERE a.assignment_id = $1 AND p.withdrawn_at IS NULL AND p.closed_at IS NULL`,
    [assignmentId],
  )
  if (existing.rows[0]?.status === 'Completed') throw conflict('REVIEW_COMPLETED', 'Review is already completed.')
  throw notFound('Assignment not found.')
})
