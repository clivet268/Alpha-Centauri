import { afterAll, describe, expect, it } from 'vitest'
import { handler } from '../src/handlers/paper/close.ts'
import { closePool, query } from '../src/shared/db.ts'
import { makeEvent, parse } from './helpers.ts'
import { cleanupReviews, saveAnswerRow, seedReview } from './review-helpers.ts'

const close = async (body: unknown) => parse(await handler(makeEvent({ method: 'POST', body })))

describe('Close Paper', () => {
  it('closes a paper whose reviews are all completed and removes its assignments and answers', async () => {
    const { paperId, assignmentId, questionIds } = await seedReview({ status: 'Completed' })
    await saveAnswerRow(assignmentId, questionIds[0], 4, 'Solid work.')

    const r = await close({ paperId })

    expect(r.status).toBe(200)
    expect(r.body.paperId).toBe(paperId)
    expect(Number.isNaN(Date.parse(r.body.closedAt))).toBe(false)
    const paper = await query(`SELECT closed_at, withdrawn_at FROM paper WHERE paper_id = $1`, [paperId])
    expect(paper.rows[0].closed_at).not.toBeNull()
    expect(paper.rows[0].withdrawn_at).toBeNull()
    const left = await query(`SELECT 1 FROM answer WHERE assignment_id = $1`, [assignmentId])
    expect(left.rows).toHaveLength(0)
  })

  it('409 REVIEWS_INCOMPLETE while a review is not completed', async () => {
    const { paperId } = await seedReview({ status: 'InProgress' })

    const r = await close({ paperId })

    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({ code: 'REVIEWS_INCOMPLETE', message: 'All reviews must be completed first.' })
  })

  afterAll(async () => {
    await cleanupReviews()
    await closePool()
  })
})
