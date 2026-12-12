import { afterAll, describe, expect, it } from 'vitest'
import { handler } from '../src/handlers/paper/withdraw.ts'
import { closePool, query } from '../src/shared/db.ts'
import { makeEvent, parse } from './helpers.ts'
import { cleanupReviews, seedReview } from './review-helpers.ts'

const withdraw = async (body: unknown) => parse(await handler(makeEvent({ method: 'DELETE', body })))

// seedReview always assigns one reviewer; remove it to get a paper with none.
async function seedPaperWithoutReviewers() {
  const { paperId, assignmentId } = await seedReview()
  await query(`DELETE FROM assignment WHERE assignment_id = $1`, [assignmentId])
  return paperId
}

describe('Withdraw Paper', () => {
  it('withdraws a paper with no reviewers', async () => {
    const paperId = await seedPaperWithoutReviewers()

    const r = await withdraw({ paperId })

    expect(r.status).toBe(200)
    expect(r.body.paperId).toBe(paperId)
    expect(Number.isNaN(Date.parse(r.body.withdrawnAt))).toBe(false)
    const { rows } = await query(`SELECT withdrawn_at FROM paper WHERE paper_id = $1`, [paperId])
    expect(rows[0].withdrawn_at).not.toBeNull()
  })

  it('409 REVIEWERS_ASSIGNED when the paper has a reviewer', async () => {
    const { paperId } = await seedReview()

    const r = await withdraw({ paperId })

    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({ code: 'REVIEWERS_ASSIGNED', message: 'Paper has reviewers assigned.' })
  })

  it('404 when the paper does not exist or is already withdrawn', async () => {
    const paperId = await seedPaperWithoutReviewers()
    await withdraw({ paperId })

    for (const id of ['pp_doesnotexist', paperId]) {
      const r = await withdraw({ paperId: id })
      expect(r.status).toBe(404)
    }
  })

  afterAll(async () => {
    await cleanupReviews()
    await closePool()
  })
})
