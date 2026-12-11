import { z } from 'zod'
import { query } from '../../shared/db.ts'
import { conflict, handle, notFound, parseQuery } from '../../shared/http.ts'
import type { Quality } from '../../shared/report.ts'
import { loadRubric, type GetRubricResponse } from '../rubric/get.ts'

const Query = z.object({
  assignmentId: z.string().startsWith('as_'),
})

export interface ReadReviewResponse {
  completedAt: string
  totalScore: number
  quality: Quality
  answers: { questionId: string; rating: number; text: string }[]
  reviewerEmail: string
  paper: { paperId: string; title: string; reference: string }
  rubric: GetRubricResponse
}

export const handler = handle(async (event): Promise<ReadReviewResponse> => {
  const { assignmentId } = parseQuery(event, Query)

  const { rows } = await query<{
    status: string
    completed_at: Date | null
    total_score: number | null
    quality: Quality | null
    reviewer_email: string
    paper_id: string
    title: string
    reference: string
    rubric_id: string
  }>(
    `SELECT a.status, a.completed_at, a.total_score, a.quality, a.reviewer_email,
            p.paper_id, p.title, p.reference,
            COALESCE(
              (SELECT q.rubric_id FROM answer an JOIN question q ON q.question_id = an.question_id
                WHERE an.assignment_id = a.assignment_id LIMIT 1),
              j.rubric_id
            ) AS rubric_id
       FROM assignment a
       JOIN paper   p ON p.paper_id   = a.paper_id
       JOIN issue   i ON i.issue_id   = p.issue_id
       JOIN journal j ON j.journal_id = i.journal_id
      WHERE a.assignment_id = $1`,
    [assignmentId],
  )
  const r = rows[0]
  if (!r) throw notFound('Assignment not found.')
  if (r.status !== 'Completed') throw conflict('REVIEW_NOT_COMPLETED', 'Review is not completed yet.')

  const [answers, rubric] = await Promise.all([
    query<{ question_id: string; rating: number; text: string }>(
      `SELECT an.question_id, an.rating, an.text
         FROM answer an JOIN question q ON q.question_id = an.question_id
        WHERE an.assignment_id = $1
        ORDER BY q.section, q.position`,
      [assignmentId],
    ),
    loadRubric(r.rubric_id),
  ])
  if (!rubric) throw notFound('Rubric not found.')

  return {
    completedAt: r.completed_at!.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    totalScore: r.total_score!,
    quality: r.quality!,
    answers: answers.rows.map((a) => ({ questionId: a.question_id, rating: a.rating, text: a.text })),
    reviewerEmail: r.reviewer_email,
    paper: { paperId: r.paper_id, title: r.title, reference: r.reference },
    rubric,
  }
})
