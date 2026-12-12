import { transaction } from '../../shared/db.ts'
import { conflict, handle, notFound } from '../../shared/http.ts'
import { buildReport, classifyQuality, type Quality } from '../../shared/report.ts'
import { Credentials, authenticate, parseReviewBody } from './_shared.ts'

// POST /review/complete
// 200 { completedAt, totalScore, quality, report }
// 400 INVALID_INPUT | 401 INVALID_PIN | 404 NOT_FOUND
// 409 INCOMPLETE_ANSWERS (details: [{ field: questionId, reason: 'UNANSWERED' }]) | REVIEW_COMPLETED

export interface CompleteReviewResponse {
  completedAt: string
  totalScore: number
  quality: Quality
  report: string
}

const ALREADY_COMPLETED = 'Review is already completed.'

export const handler = handle(async (event): Promise<CompleteReviewResponse> => {
  const { reviewToken, pin } = parseReviewBody(event, Credentials)

  // authenticate() uses the pool. Do it BEFORE the transaction: a Lambda pool has one
  // connection, so a pool query while the transaction holds it would wait forever.
  const ctx = await authenticate(reviewToken, pin)
  if (ctx.status === 'Completed') throw conflict('REVIEW_COMPLETED', ALREADY_COMPLETED)

  return transaction(async (client) => {
    // Lock the assignment so two Complete clicks (or an answer save) can't interleave.
    const { rows: locked } = await client.query<{ status: string }>(
      `SELECT status FROM assignment WHERE assignment_id = $1 FOR UPDATE`,
      [ctx.assignmentId],
    )
    if (!locked[0]) throw notFound('Review link is no longer valid.')
    if (locked[0].status === 'Completed') throw conflict('REVIEW_COMPLETED', ALREADY_COMPLETED)

    const { rows: rubrics } = await client.query<{
      name: string
      low_threshold: number | null
      high_threshold: number | null
    }>(`SELECT name, low_threshold, high_threshold FROM rubric WHERE rubric_id = $1`, [ctx.rubricId])
    const rubric = rubrics[0]
    // Journals can only adopt Published rubrics, which always have both thresholds.
    if (!rubric || rubric.low_threshold === null || rubric.high_threshold === null) {
      throw new Error(`Rubric ${ctx.rubricId} has no thresholds.`)
    }

    const { rows: questionRows } = await client.query<{
      question_id: string
      section: number
      text: string
    }>(
      `SELECT question_id, section, text
         FROM question WHERE rubric_id = $1
        ORDER BY section, position`,
      [ctx.rubricId],
    )
    const { rows: answerRows } = await client.query<{
      question_id: string
      rating: number
      text: string
    }>(
      `SELECT a.question_id, a.rating, a.text
         FROM answer a JOIN question q ON q.question_id = a.question_id
        WHERE a.assignment_id = $1 AND q.rubric_id = $2
        ORDER BY q.section, q.position`,
      [ctx.assignmentId, ctx.rubricId],
    )

    const questions = questionRows.map((q) => ({
      questionId: q.question_id,
      section: q.section,
      text: q.text,
    }))
    const answers = answerRows.map((a) => ({
      questionId: a.question_id,
      rating: a.rating,
      text: a.text,
    }))

    // Every question needs a saved answer (rating + comment are both NOT NULL in the table).
    const answered = new Set(answers.map((a) => a.questionId))
    const unanswered = questions.filter((q) => !answered.has(q.questionId))
    if (unanswered.length > 0) {
      throw conflict(
        'INCOMPLETE_ANSWERS',
        'Answer all questions before completing.',
        unanswered.map((q) => ({ field: q.questionId, reason: 'UNANSWERED' })),
      )
    }

    const totalScore = answers.reduce((sum, a) => sum + a.rating, 0)
    const quality = classifyQuality(totalScore, rubric.low_threshold, rubric.high_threshold)

    const { rows: done } = await client.query<{ completed_at: Date }>(
      `UPDATE assignment
          SET status = 'Completed', completed_at = now(), total_score = $2, quality = $3::quality_class
        WHERE assignment_id = $1
        RETURNING completed_at`,
      [ctx.assignmentId, totalScore, quality],
    )
    const completedAt = done[0].completed_at

    // Same builder as /review/access, fed the same values, so both return identical text.
    const report = buildReport({
      paperTitle: ctx.paperTitle,
      paperReference: ctx.paperReference,
      journalName: ctx.journalName,
      volume: ctx.volume,
      number: ctx.number,
      rubricName: rubric.name,
      lowThreshold: rubric.low_threshold,
      highThreshold: rubric.high_threshold,
      completedAt,
      totalScore,
      quality,
      questions,
      answers,
    })

    return {
      completedAt: completedAt.toISOString().replace(/\.\d{3}Z$/, 'Z'),
      totalScore,
      quality,
      report,
    }
  })
})
