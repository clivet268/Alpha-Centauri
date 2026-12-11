import { afterAll, describe, expect, it } from 'vitest'
import { handler as readHandler } from '../src/handlers/reviewer/read.ts'
import { closePool } from '../src/shared/db.ts'
import type { Event } from '../src/shared/http.ts'
import { parse } from './helpers.ts'
import { cleanupReviews, PAPER_TITLE, saveAnswerRow, seedReview } from './review-helpers.ts'

const read = async (assignmentId: string) =>
  parse(
    await readHandler({ httpMethod: 'GET', headers: {}, body: null, queryStringParameters: { assignmentId } } as unknown as Event),
  )

describe('Read Review', () => {
  it('returns the completed review with its answers and rubric', async () => {
    const { assignmentId, questionIds, rubricId } = await seedReview({ status: 'Completed' })
    await saveAnswerRow(assignmentId, questionIds[0], 4, 'Good')
    await saveAnswerRow(assignmentId, questionIds[1], 2, 'Weak')

    const r = await read(assignmentId)

    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({
      completedAt: '2026-10-20T16:02:11Z',
      totalScore: 36,
      quality: 'Moderate',
      answers: [
        { questionId: questionIds[0], rating: 4, text: 'Good' },
        { questionId: questionIds[1], rating: 2, text: 'Weak' },
      ],
      paper: { title: PAPER_TITLE },
      rubric: { rubricId },
    })
  })

  it('409 when the review is not completed', async () => {
    const { assignmentId } = await seedReview({ status: 'InProgress' })

    const r = await read(assignmentId)

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEW_NOT_COMPLETED')
  })
})

afterAll(async () => {
  await cleanupReviews()
  await closePool()
})
