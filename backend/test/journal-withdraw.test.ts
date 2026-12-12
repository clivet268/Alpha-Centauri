import { afterAll, describe, expect, it } from 'vitest'
import { handler } from '../src/handlers/journal/withdraw.ts'
import { handler as accessHandler } from '../src/handlers/reviewer/access.ts'
import { closePool, query } from '../src/shared/db.ts'
import { makeEvent, parse } from './helpers.ts'
import { cleanupReviews, seedReview } from './review-helpers.ts'

const withdraw = async (body: unknown) => parse(await handler(makeEvent({ body })))

async function withdrawnAt(journalId: string): Promise<Date | null> {
  const { rows } = await query<{ withdrawn_at: Date | null }>(
    `SELECT withdrawn_at FROM journal WHERE journal_id = $1`,
    [journalId],
  )
  return rows[0].withdrawn_at
}

describe('Withdraw Journal', () => {
  it.each(['UrlIssued', 'Completed'] as const)(
    'withdraws a journal whose only review is %s',
    async (status) => {
      const { journalId } = await seedReview({ status })

      const r = await withdraw({ journalId })

      expect(r.status).toBe(200)
      expect(r.body.journalId).toBe(journalId)
      expect(r.body.withdrawnAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
      expect(await withdrawnAt(journalId)).not.toBeNull()
    },
  )

  it('withdraws a journal that has no reviews at all', async () => {
    const { journalId, assignmentId } = await seedReview({ status: 'UrlIssued' })
    await query(`DELETE FROM assignment WHERE assignment_id = $1`, [assignmentId])

    const r = await withdraw({ journalId })

    expect(r.status).toBe(200)
    expect(await withdrawnAt(journalId)).not.toBeNull()
  })

  it('409 REVIEWS_IN_PROGRESS and leaves the journal active', async () => {
    const { journalId } = await seedReview({ status: 'InProgress' })

    const r = await withdraw({ journalId })

    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({
      code: 'REVIEWS_IN_PROGRESS',
      message: 'Journal has reviews in progress.',
    })
    expect(await withdrawnAt(journalId)).toBeNull()
  })

  it('409 when one review is in progress even if others are completed', async () => {
    const { journalId, paperId } = await seedReview({ status: 'Completed' })
    await query(
      `INSERT INTO assignment (paper_id, reviewer_email, deadline, status, review_token, pin_hash)
       VALUES ($1, $2, current_date + 14, 'InProgress', $3, 'x')`,
      [paperId, `reviewer-${crypto.randomUUID()}@test.org`, crypto.randomUUID().replace(/-/g, '').slice(0, 12)],
    )

    const r = await withdraw({ journalId })

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEWS_IN_PROGRESS')
    expect(await withdrawnAt(journalId)).toBeNull()
  })

  it('does not look at reviews that belong to another journal', async () => {
    const busy = await seedReview({ status: 'InProgress' })
    const quiet = await seedReview({ status: 'Completed' })

    const r = await withdraw({ journalId: quiet.journalId })

    expect(r.status).toBe(200)
    expect(await withdrawnAt(busy.journalId)).toBeNull()
  })

  it('404 for an unknown journal', async () => {
    const r = await withdraw({ journalId: 'jr_doesnotexist' })
    expect(r.status).toBe(404)
    expect(r.body.error).toEqual({ code: 'NOT_FOUND', message: 'Journal not found.' })
  })

  it('404 when the journal is already withdrawn, and keeps the first withdrawal time', async () => {
    const { journalId } = await seedReview({ status: 'Completed' })
    await withdraw({ journalId })
    const first = await withdrawnAt(journalId)

    const r = await withdraw({ journalId })

    expect(r.status).toBe(404)
    expect(await withdrawnAt(journalId)).toEqual(first)
  })

  it('400 when journalId is missing or blank', async () => {
    for (const body of [{}, { journalId: '' }, { journalId: '   ' }]) {
      const r = await withdraw(body)
      expect(r.status).toBe(400)
      expect(r.body.error).toEqual({ code: 'INVALID_INPUT', message: 'journalId is required.' })
    }
  })

  it('400 when journalId is not a journal ID', async () => {
    for (const journalId of ['bad', 'jr_', 'jr_has space', 'rb_abc123', 'is_abc123']) {
      const r = await withdraw({ journalId })
      expect(r.status).toBe(400)
      expect(r.body.error).toEqual({
        code: 'INVALID_INPUT',
        message: 'journalId is not a valid journal ID.',
      })
    }
  })

  it('400 for a body that is not JSON', async () => {
    const r = parse(await handler({ ...makeEvent({}), body: '{nope' }))
    expect(r.status).toBe(400)
    expect(r.body.error.code).toBe('INVALID_INPUT')
  })

  it('kills the journal’s reviewer links', async () => {
    const { journalId, reviewToken, pin } = await seedReview({ status: 'UrlIssued' })
    await withdraw({ journalId })

    const r = parse(await accessHandler(makeEvent({ body: { reviewToken, pin } })))

    expect(r.status).toBe(404)
    expect(r.body.error).toEqual({ code: 'NOT_FOUND', message: 'Review link is no longer valid.' })
  })

  afterAll(async () => {
    await cleanupReviews()
    await closePool()
  })
})
