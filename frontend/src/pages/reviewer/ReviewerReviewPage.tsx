import { Alert, Button, Code, Grid, Paper, Progress, Text } from '@mantine/core'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import Badge from '../../components/Badge'
import ConfirmModal from '../../components/ConfirmModal'
import InfoBar from '../../components/InfoBar'
import Page from '../../components/Page'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import PageHeader from '../../components/PageHeader'
import type { Rating } from '../../types'
import { ApiError } from '../../services/api.ts'
import { getStoredReviewCredentials } from '../../services/reviewSession.ts'
import {
  accessReview,
  completeReview,
  saveAnswer,
  toTableAnswers,
  toTableQuestions,
  type ReviewAccess,
  type ReviewAnswer,
  type ReviewCredentials,
} from '../../services/reviews.ts'

type Load =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; review: ReviewAccess }

export default function ReviewerReviewPage() {
  const navigate = useNavigate()
  const [creds] = useState<ReviewCredentials | null>(getStoredReviewCredentials)
  const [load, setLoad] = useState<Load>({ phase: 'loading' })
  const [answers, setAnswers] = useState<ReviewAnswer[]>([])
  const [savingId, setSavingId] = useState<string | null>(null)
  const [status, setStatus] = useState<{ text: string; error?: boolean }>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  // Bump to refetch the review (after completing it).
  const [reloads, setReloads] = useState(0)
  const [completing, setCompleting] = useState(false)
  const [completeError, setCompleteError] = useState<string>()

  useEffect(() => {
    if (!creds) {
      navigate('/review')
      return
    }
    let cancelled = false
    accessReview(creds)
      .then((review) => {
        if (cancelled) return
        setAnswers(review.answers)
        setLoad({ phase: 'ready', review })
      })
      .catch((e) => {
        if (!cancelled) {
          setLoad({
            phase: 'error',
            message:
              e instanceof ApiError ? e.message : 'Could not load the review.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [creds, navigate, reloads])

  const review = load.phase === 'ready' ? load.review : null
  const tableQuestions = useMemo(
    () => (review ? toTableQuestions(review.rubric.questions) : []),
    [review],
  )
  const tableAnswers = useMemo(() => toTableAnswers(answers), [answers])
  // Same numbering the table shows: by section, then position.
  const questionNumber = useMemo(
    () =>
      new Map(
        [...tableQuestions]
          .sort((a, b) => a.section - b.section || a.position - b.position)
          .map((q, i) => [q.questionId, i + 1]),
      ),
    [tableQuestions],
  )

  const back = { label: 'Back to Access', to: '/review' }

  if (!review) {
    return (
      <Page width="wide">
        <PageHeader back={back} title="Review" />
        {load.phase === 'error' ? (
          <Alert color="red" role="alert">
            {load.message}
          </Alert>
        ) : (
          <Text c="dimmed" ta="center">
            Loading review...
          </Text>
        )}
      </Page>
    )
  }

  const completedReview = review.status === 'Completed' ? review : null
  const completed = completedReview !== null
  const { lowThreshold, highThreshold } = review.rubric
  const maxScore = review.rubric.questions.length * 5
  // Only saved answers count; a score picked but not yet saved with Update Answer is not included.
  const savedTotal = answers.reduce((sum, a) => sum + a.rating, 0)
  const scoreValue = completedReview
    ? `${completedReview.totalScore} / ${maxScore} - ${completedReview.quality}`
    : `${savedTotal} / ${maxScore}`

  async function handleSaveAnswer(
    questionId: string,
    rating: Rating | null,
    text: string,
  ) {
    if (!creds || savingId) return
    const n = questionNumber.get(questionId)
    if (rating === null || text.trim().length === 0) {
      setStatus({
        text: `Question ${n}: choose a score and write a comment before updating.`,
        error: true,
      })
      return
    }
    setSavingId(questionId)
    try {
      await saveAnswer(creds, { questionId, rating, text })
      setAnswers((prev) => [
        ...prev.filter((a) => a.questionId !== questionId),
        { questionId, rating, text },
      ])
      setStatus({ text: `Last update: question ${n} saved.` })
    } catch (e) {
      setStatus({
        text: `Question ${n} was not saved: ${e instanceof ApiError ? e.message : 'please try again.'}`,
        error: true,
      })
    } finally {
      setSavingId(null)
    }
  }

  async function handleComplete() {
    if (!creds || completing) return
    setCompleting(true)
    setCompleteError(undefined)
    try {
      await completeReview(creds)
      setConfirmOpen(false)
      setStatus({ text: 'Review completed.' })
      setReloads((n) => n + 1) // refetch: final score, quality and report appear
    } catch (e) {
      if (e instanceof ApiError && e.code === 'REVIEW_COMPLETED') {
        // Completed elsewhere (another tab): just show the completed review.
        setConfirmOpen(false)
        setReloads((n) => n + 1)
      } else if (e instanceof ApiError && e.code === 'INCOMPLETE_ANSWERS') {
        const missing = (e.details ?? [])
          .map((d) => questionNumber.get((d as { field: string }).field))
          .filter((n): n is number => n !== undefined)
          .sort((a, b) => a - b)
        setCompleteError(
          missing.length > 0
            ? `${e.message} Missing: question ${missing.join(', ')}.`
            : e.message,
        )
      } else {
        setCompleteError(
          e instanceof ApiError ? e.message : 'Could not complete the review.',
        )
      }
    } finally {
      setCompleting(false)
    }
  }

  async function copyReport() {
    if (!completedReview) return
    try {
      await navigator.clipboard.writeText(completedReview.report)
      setCopied(true)
    } catch {
      setCopied(false) // clipboard blocked; the text is selectable in the box
    }
  }

  const totalQuestions = review.rubric.questions.length

  return (
    <Page width="wide" pb={0}>
      <PageHeader
        back={back}
        title={review.paper.title}
        badge={<Badge value={review.status} />}
      />
      <InfoBar
        items={[
          { label: 'Journal', value: review.journal.name },
          {
            label: 'Issue',
            value: `Vol. ${review.journal.volume} No. ${review.journal.number}`,
          },
          { label: 'Deadline', value: review.deadline },
        ]}
      />
      <form onSubmit={(e) => e.preventDefault()}>
        <Alert color="yellow" mb="sm">
          {completed
            ? 'This review is completed and can no longer be changed.'
            : 'Every question needs a score and a comment before you can complete. Save each question with Update Answer.'}
        </Alert>
        <RubricTable
          mode="answer"
          questions={tableQuestions}
          answers={tableAnswers}
          viewUrl={review.paper.reference}
          onSaveAnswer={handleSaveAnswer}
          savingQuestionId={savingId}
          readOnly={completed}
          summary={
            <ScoreSummary
              label={completed ? 'Your Final Score' : 'Your Saved Total'}
              score={completedReview ? completedReview.totalScore : savedTotal}
              max={maxScore}
              low={lowThreshold}
              high={highThreshold}
              quality={completedReview?.quality}
            />
          }
        />
        {completedReview && (
          <Paper withBorder p="sm" mt="sm">
            <Text>Review report (copy this into your review system):</Text>
            <Code block my="xs">
              {completedReview.report}
            </Code>
            <Button variant="default" onClick={copyReport}>
              {copied ? 'Copied' : 'Copy Report'}
            </Button>
          </Paper>
        )}
        <Paper
          withBorder
          pos="sticky"
          bottom={0}
          mt="md"
          px="md"
          py="sm"
          style={{ zIndex: 5 }}
        >
          <Grid align="center">
            <Grid.Col span="auto">
              <Text
                size="sm"
                c={status?.error ? 'red' : 'dimmed'}
                role={status?.error ? 'alert' : 'status'}
              >
                {status?.text ??
                  (completed
                    ? 'Review completed.'
                    : 'Answers are saved per question.')}
              </Text>
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 4 }}>
              <Text size="sm" fw={600} mb={6}>
                {answers.length} of {totalQuestions} answered &middot;{' '}
                {scoreValue}
              </Text>
              <Progress
                size="sm"
                color={
                  totalQuestions > 0 && answers.length >= totalQuestions
                    ? 'green'
                    : undefined
                }
                value={
                  totalQuestions ? (answers.length / totalQuestions) * 100 : 0
                }
              />
            </Grid.Col>
            {!completed && (
              <Grid.Col span="content">
                <Button onClick={() => setConfirmOpen(true)}>
                  Complete Review
                </Button>
              </Grid.Col>
            )}
          </Grid>
        </Paper>
      </form>

      <ConfirmModal
        open={confirmOpen}
        title="Complete Review"
        confirmLabel="Confirm Complete"
        busy={completing}
        error={completeError}
        onClose={() => {
          setConfirmOpen(false)
          setCompleteError(undefined)
        }}
        onConfirm={handleComplete}
      >
        All questions need a score and a comment.
        <br />
        Once completed you cannot change your answers.
        <br />
        Submit review for "{review.paper.title}"?
      </ConfirmModal>
    </Page>
  )
}
