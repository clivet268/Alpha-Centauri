import { afterAll, describe, expect, it } from 'vitest'
import { handler as assignHandler } from '../src/handlers/reviewer/assign.ts'
import { handler as urlHandler } from '../src/handlers/reviewer/url.ts'
import { closePool, query } from '../src/shared/db.ts'
import { verifyPassword } from '../src/shared/password.ts'
import { makeEvent, parse } from './helpers.ts'
import { cleanupReviews, seedReview } from './review-helpers.ts'

const generate = async (body: unknown) => parse(await urlHandler(makeEvent({ body })))

async function newAssignment() {
  const { paperId } = await seedReview()
  const r = parse(
    await assignHandler(
      makeEvent({ body: { paperId, reviewerEmail: `reviewer-${crypto.randomUUID()}@test.org`, deadline: '2027-01-15' } }),
    ),
  )
  return r.body.assignmentId as string
}

describe('Generate Review URL', () => {
  it('issues a token URL and PIN, stores only the PIN hash, and marks the review UrlIssued', async () => {
    const assignmentId = await newAssignment()

    const r = await generate({ assignmentId })

    expect(r.status).toBe(200)
    expect(r.body.url).toMatch(/\/r\/[A-Za-z0-9]{12}$/)
    expect(r.body.pin).toMatch(/^\d{6}$/)
    const { rows } = await query(`SELECT status, review_token, pin_hash FROM assignment WHERE assignment_id = $1`, [
      assignmentId,
    ])
    expect(rows[0].status).toBe('UrlIssued')
    expect(r.body.url.endsWith(`/r/${rows[0].review_token}`)).toBe(true)
    expect(await verifyPassword(r.body.pin, rows[0].pin_hash)).toBe(true)
  })

  it('409 when the review is already completed', async () => {
    const { assignmentId } = await seedReview({ status: 'Completed' })

    const r = await generate({ assignmentId })

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEW_COMPLETED')
  })
})

afterAll(async () => {
  await cleanupReviews()
  await closePool()
})
