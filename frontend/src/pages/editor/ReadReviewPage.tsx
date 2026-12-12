import { Alert } from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import Badge from '../../components/Badge'
import InfoBar from '../../components/InfoBar'
import LogoutButton from '../../components/LogoutButton'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import { ApiError } from '../../services/api'
import {
  readReview,
  toTableAnswers,
  toTableQuestions,
  type ReadReview,
} from '../../services/reviews'

const BACK = { label: 'Back to Dashboard', to: '/editor/dashboard' }
const MAX_RATING = 5

type Load =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; review: ReadReview }

export default function ReadReviewPage() {
  const [searchParams] = useSearchParams()
  const assignmentId = searchParams.get('assignmentId')
  const [load, setLoad] = useState<Load>({ phase: 'loading' })

  useEffect(() => {
    if (!assignmentId) {
      setLoad({ phase: 'error', message: 'No review selected.' })
      return
    }
    let cancelled = false
    setLoad({ phase: 'loading' })
    readReview(assignmentId)
      .then((review) => !cancelled && setLoad({ phase: 'ready', review }))
      .catch(
        (e: unknown) =>
          !cancelled &&
          setLoad({
            phase: 'error',
            message:
              e instanceof ApiError ? e.message : 'Could not load the review.',
          }),
      )
    return () => {
      cancelled = true
    }
  }, [assignmentId])

  const review = load.phase === 'ready' ? load.review : undefined
  const questions = useMemo(
    () => (review ? toTableQuestions(review.rubric.questions) : []),
    [review],
  )
  const answers = useMemo(
    () => (review ? toTableAnswers(review.answers) : []),
    [review],
  )

  if (load.phase !== 'ready') {
    return (
      <Page width="wide">
        <PageHeader
          back={BACK}
          title={load.phase === 'loading' ? 'Loading review...' : 'Read Review'}
          right={<LogoutButton role="editor" />}
        />
        {load.phase === 'error' && (
          <Alert color="red" role="alert">
            {load.message}
          </Alert>
        )}
      </Page>
    )
  }

  const { review: r } = load

  return (
    <Page width="wide">
      <PageHeader
        back={BACK}
        title={r.paper.title}
        badge={<Badge value="Completed" />}
        right={<LogoutButton role="editor" />}
      />
      <InfoBar
        items={[
          { label: 'Paper', value: r.paper.paperId, mono: true },
          { label: 'Assignment', value: assignmentId, mono: true },
          { label: 'Reviewer', value: r.reviewerEmail },
          { label: 'Completed', value: r.completedAt.slice(0, 10) },
        ]}
      />
      <Alert color="yellow" mb="sm">
        Read-only. The reviewer's chosen score is highlighted and their comment
        shown under each question.
      </Alert>
      <RubricTable
        mode="review"
        questions={questions}
        answers={answers}
        viewUrl={r.paper.reference}
        summary={
          <ScoreSummary
            label="Total Score Given"
            score={r.totalScore}
            max={MAX_RATING * questions.length}
            low={r.rubric.lowThreshold}
            high={r.rubric.highThreshold}
            quality={r.quality}
          />
        }
      />
    </Page>
  )
}
