import { afterAll, describe, expect, it } from 'vitest'
import { handler as assignHandler } from '../src/handlers/reviewer/assign.ts'
import { handler as withdrawHandler } from '../src/handlers/reviewer/withdraw.ts'
import { closePool, query } from '../src/shared/db.ts'
import { makeEvent, parse } from './helpers.ts'
import { cleanupReviews, seedReview } from './review-helpers.ts'

const assign = async (body: unknown) => parse(await assignHandler(makeEvent({ body })))
const withdraw = async (body: unknown) => parse(await withdrawHandler(makeEvent({ method: 'DELETE', body })))
const email = () => `reviewer-${crypto.randomUUID()}@test.org`

describe('Assign Reviewer', () => {
  it('assigns a reviewer to a paper', async () => {
    const { paperId } = await seedReview()
    const reviewerEmail = email()

    const r = await assign({ paperId, reviewerEmail, deadline: '2027-01-15' })

    expect(r.status).toBe(200)
    const { rows } = await query(`SELECT paper_id, reviewer_email, status FROM assignment WHERE assignment_id = $1`, [
      r.body.assignmentId,
    ])
    expect(rows[0]).toEqual({ paper_id: paperId, reviewer_email: reviewerEmail, status: 'Assigned' })
  })

  it('409 when the reviewer is already assigned to the paper', async () => {
    const { paperId } = await seedReview()
    const reviewerEmail = email()
    await assign({ paperId, reviewerEmail, deadline: '2027-01-15' })

    const r = await assign({ paperId, reviewerEmail, deadline: '2027-01-15' })

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEWER_ALREADY_ASSIGNED')
  })

  it('404 when the paper does not exist', async () => {
    const r = await assign({ paperId: 'pp_doesnotexist', reviewerEmail: email(), deadline: '2027-01-15' })
    expect(r.status).toBe(404)
  })
})

describe('Withdraw Reviewer', () => {
  it('removes the assignment', async () => {
    const { assignmentId } = await seedReview()

    const r = await withdraw({ assignmentId })

    expect(r.status).toBe(200)
    expect(r.body).toEqual({ assignmentId })
    const { rows } = await query(`SELECT 1 FROM assignment WHERE assignment_id = $1`, [assignmentId])
    expect(rows).toHaveLength(0)
  })

  it('404 when the assignment does not exist', async () => {
    const r = await withdraw({ assignmentId: 'as_doesnotexist' })
    expect(r.status).toBe(404)
  })
})

afterAll(async () => {
  await cleanupReviews()
  await closePool()
})
