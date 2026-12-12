import { afterAll, describe, expect, it } from 'vitest'
import { handler as accessHandler } from '../src/handlers/reviewer/access.ts'
import { handler as answerHandler } from '../src/handlers/reviewer/answer.ts'
import { handler } from '../src/handlers/reviewer/complete.ts'
import { closePool, query } from '../src/shared/db.ts'
import { makeEvent, parse } from './helpers.ts'
import { PAPER_TITLE, cleanupReviews, readAnswers, saveAnswerRow, seedReview } from './review-helpers.ts'

const complete = async (body: unknown) => parse(await handler(makeEvent({ body })))

async function readAssignment(assignmentId: string) {
  const { rows } = await query<{
    status: string
    total_score: number | null
    quality: string | null
    completed_at: Date | null
  }>(`SELECT status, total_score, quality, completed_at FROM assignment WHERE assignment_id = $1`, [assignmentId])
  return rows[0]
}

const setThresholds = (rubricId: string, low: number, high: number) =>
  query(`UPDATE rubric SET low_threshold = $2, high_threshold = $3 WHERE rubric_id = $1`, [rubricId, low, high])

// Saves one answer per question, in question order.
async function answerAll(assignmentId: string, questionIds: string[], ratings: number[]) {
  for (const [i, questionId] of questionIds.entries()) {
    await saveAnswerRow(assignmentId, questionId, ratings[i], `Comment ${i + 1}`)
  }
}

describe('Complete Review', () => {
  it('completes a fully answered review and returns score, quality and report', async () => {
    const { reviewToken, pin, assignmentId, questionIds, rubricId } = await seedReview({ status: 'InProgress' })
    await setThresholds(rubricId, 4, 9)
    await answerAll(assignmentId, questionIds, [5, 5])

    const r = await complete({ reviewToken, pin })

    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ totalScore: 10, quality: 'High' })
    expect(r.body.completedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(Math.abs(Date.now() - Date.parse(r.body.completedAt))).toBeLessThan(5 * 60_000)
    expect(r.body.report).toContain(PAPER_TITLE)
    expect(r.body.report).toContain('Q1 [Section 1] Question 1')
    expect(r.body.report).toContain('Rating: 5/5')
    expect(r.body.report).toContain('Comment: Comment 2')
    expect(r.body.report).toMatch(/Score:\s+10/)
    expect(r.body.report).toMatch(/Quality:\s+High/)
  })

  it('stores the result on the assignment', async () => {
    const { reviewToken, pin, assignmentId, questionIds, rubricId } = await seedReview()
    await setThresholds(rubricId, 4, 20)
    await answerAll(assignmentId, questionIds, [3, 4])

    const r = await complete({ reviewToken, pin })

    const row = await readAssignment(assignmentId)
    expect(row.status).toBe('Completed')
    expect(row.total_score).toBe(7)
    expect(row.quality).toBe('Moderate')
    expect(row.completed_at).toBeInstanceOf(Date)
    expect(Math.abs(row.completed_at!.getTime() - Date.parse(r.body.completedAt))).toBeLessThan(1000)
  })

  it('classifies quality: score >= high is High, score < low is Low, otherwise Moderate', async () => {
    // Total score is always 10 (5 + 5).
    const cases = [
      { low: 4, high: 9, quality: 'High' },
      { low: 4, high: 10, quality: 'High' }, // boundary: equal to high
      { low: 10, high: 20, quality: 'Moderate' }, // boundary: equal to low
      { low: 5, high: 20, quality: 'Moderate' },
      { low: 11, high: 20, quality: 'Low' },
    ]
    for (const { low, high, quality } of cases) {
      const { reviewToken, pin, assignmentId, questionIds, rubricId } = await seedReview()
      await setThresholds(rubricId, low, high)
      await answerAll(assignmentId, questionIds, [5, 5])

      const r = await complete({ reviewToken, pin })

      expect(r.status).toBe(200)
      expect([low, high, r.body.quality]).toEqual([low, high, quality])
    }
  })

  it('returns the same report when the completed review is accessed afterwards', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [2, 1])

    const done = await complete({ reviewToken, pin })
    const access = parse(await accessHandler(makeEvent({ body: { reviewToken, pin } })))

    expect(access.status).toBe(200)
    expect(access.body).toMatchObject({
      status: 'Completed',
      totalScore: done.body.totalScore,
      quality: done.body.quality,
    })
    expect(access.body.report).toBe(done.body.report)
    // /review/access keeps milliseconds, /review/complete follows the payload sheet and drops them.
    expect(Math.floor(Date.parse(access.body.completedAt) / 1000)).toBe(Math.floor(Date.parse(done.body.completedAt) / 1000))
  })

  it('locks the answers once completed', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [3, 3])
    await complete({ reviewToken, pin })

    const r = parse(
      await answerHandler(
        makeEvent({ body: { reviewToken, pin, questionId: questionIds[0], rating: 1, text: 'Too late' } }),
      ),
    )

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEW_COMPLETED')
    expect((await readAnswers(assignmentId))[0]).toEqual({ question_id: questionIds[0], rating: 3, text: 'Comment 1' })
  })

  it('409 INCOMPLETE_ANSWERS lists the unanswered questions and completes nothing', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview({ status: 'InProgress' })
    await saveAnswerRow(assignmentId, questionIds[0], 4, 'Only this one')

    const r = await complete({ reviewToken, pin })

    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({
      code: 'INCOMPLETE_ANSWERS',
      message: 'Answer all questions before completing.',
      details: [{ field: questionIds[1], reason: 'UNANSWERED' }],
    })
    const row = await readAssignment(assignmentId)
    expect(row).toMatchObject({ status: 'InProgress', total_score: null, quality: null, completed_at: null })
  })

  it('409 INCOMPLETE_ANSWERS lists every question, in order, when none are answered', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview({ status: 'UrlIssued', questions: 3 })

    const r = await complete({ reviewToken, pin })

    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('INCOMPLETE_ANSWERS')
    expect(r.body.error.details).toEqual(questionIds.map((field) => ({ field, reason: 'UNANSWERED' })))
    expect((await readAssignment(assignmentId)).status).toBe('UrlIssued')
  })

  it('can be completed after the missing answer is saved', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview()
    await saveAnswerRow(assignmentId, questionIds[0], 4, 'First')
    expect((await complete({ reviewToken, pin })).status).toBe(409)

    await saveAnswerRow(assignmentId, questionIds[1], 2, 'Second')
    const r = await complete({ reviewToken, pin })

    expect(r.status).toBe(200)
    expect(r.body.totalScore).toBe(6)
  })

  it('409 REVIEW_COMPLETED for a review that is already completed, keeping the first result', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [5, 4])
    const first = await complete({ reviewToken, pin })
    const stored = await readAssignment(assignmentId)

    const r = await complete({ reviewToken, pin })

    expect(r.status).toBe(409)
    expect(r.body.error).toEqual({ code: 'REVIEW_COMPLETED', message: 'Review is already completed.' })
    expect(await readAssignment(assignmentId)).toEqual(stored)
    expect(first.body.totalScore).toBe(9)
  })

  it('409 REVIEW_COMPLETED for a review that was seeded as completed', async () => {
    const { reviewToken, pin } = await seedReview({ status: 'Completed' })
    const r = await complete({ reviewToken, pin })
    expect(r.status).toBe(409)
    expect(r.body.error.code).toBe('REVIEW_COMPLETED')
  })

  it('only one of two simultaneous completions wins', async () => {
    const { reviewToken, pin, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [5, 5])

    const results = await Promise.all([complete({ reviewToken, pin }), complete({ reviewToken, pin })])

    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect((await readAssignment(assignmentId)).status).toBe('Completed')
  })

  it('400 when reviewToken is missing', async () => {
    const r = await complete({ pin: '042817' })
    expect(r.status).toBe(400)
    expect(r.body.error).toEqual({ code: 'INVALID_INPUT', message: 'reviewToken is required.' })
  })

  it('400 when the pin is not a 6-digit string, and completes nothing', async () => {
    const { reviewToken, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [5, 5])
    for (const pin of ['12345', '1234567', 'abcdef', 42817, null, undefined]) {
      const r = await complete({ reviewToken, pin })
      expect(r.status).toBe(400)
      expect(r.body.error).toEqual({ code: 'INVALID_INPUT', message: 'pin must be a 6-digit string.' })
    }
    expect((await readAssignment(assignmentId)).status).toBe('InProgress')
  })

  it('401 INVALID_PIN for a wrong PIN and completes nothing', async () => {
    const { reviewToken, assignmentId, questionIds } = await seedReview()
    await answerAll(assignmentId, questionIds, [5, 5])

    const r = await complete({ reviewToken, pin: '000000' })

    expect(r.status).toBe(401)
    expect(r.body.error).toEqual({ code: 'INVALID_PIN', message: 'The PIN is incorrect.' })
    expect((await readAssignment(assignmentId)).status).toBe('InProgress')
  })

  it('404 for an unknown or malformed token', async () => {
    for (const reviewToken of ['nopenopenope', 'short', 'has space!!!']) {
      const r = await complete({ reviewToken, pin: '042817' })
      expect(r.status).toBe(404)
      expect(r.body.error).toEqual({ code: 'NOT_FOUND', message: 'Review link is no longer valid.' })
    }
  })

  it('404 when the paper is withdrawn or closed, or the journal is withdrawn', async () => {
    for (const seed of [{ paperWithdrawn: true }, { paperClosed: true }, { journalWithdrawn: true }]) {
      const { reviewToken, pin, assignmentId, questionIds } = await seedReview(seed)
      await answerAll(assignmentId, questionIds, [5, 5])

      const r = await complete({ reviewToken, pin })

      expect(r.status).toBe(404)
      expect(r.body.error.code).toBe('NOT_FOUND')
      expect((await readAssignment(assignmentId)).status).toBe('InProgress')
    }
  })

  afterAll(async () => {
    await cleanupReviews()
    await closePool()
  })
})
