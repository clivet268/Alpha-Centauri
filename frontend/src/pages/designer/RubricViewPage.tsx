import { Alert } from '@mantine/core'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import Badge from '../../components/Badge'
import LogoutButton from '../../components/LogoutButton'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import { ApiError } from '../../services/api'
import { viewRubric, type Rubric } from '../../services/rubrics'
import { tableQuestions } from './tableQuestions'

const MAX_RATING = 5

const BACK = { label: 'Back to Rubrics', to: '/designer/rubric' }

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; rubric: Rubric }

function errorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Could not load rubric.'
  return err.status === 404 || err.status === 400
    ? 'Rubric not found or not published.'
    : err.message
}

export default function RubricViewPage() {
  const { rubricId = '' } = useParams()
  const [result, setResult] = useState<{ rubricId: string; load: Load }>()
  const load: Load =
    result?.rubricId === rubricId ? result.load : { status: 'loading' }

  useEffect(() => {
    let stale = false
    viewRubric(rubricId)
      .then((rubric) => {
        if (!stale) {
          setResult({ rubricId, load: { status: 'loaded', rubric } })
        }
      })
      .catch((err: unknown) => {
        if (!stale) {
          setResult({
            rubricId,
            load: { status: 'error', message: errorMessage(err) },
          })
        }
      })
    return () => {
      stale = true
    }
  }, [rubricId])

  if (load.status !== 'loaded') {
    return (
      <Page width="wide">
        <PageHeader
          back={BACK}
          title={load.status === 'loading' ? 'Loading rubric...' : 'Rubric'}
          right={<LogoutButton role="designer" />}
        />
        {load.status === 'error' && (
          <Alert color="red" role="alert">
            {load.message}
          </Alert>
        )}
      </Page>
    )
  }

  const { rubric } = load

  return (
    <Page width="wide">
      <PageHeader
        back={BACK}
        title={rubric.name}
        badge={<Badge value={rubric.state} />}
        meta={
          <>
            {rubric.publishDate
              ? `Published ${rubric.publishDate}`
              : 'Not published yet'}
          </>
        }
        right={<LogoutButton role="designer" />}
      />

      <Alert color="yellow" mb="sm">
        Read-only view. This is how reviewers and editors see the rubric.
      </Alert>
      <RubricTable
        mode="view"
        questions={tableQuestions(rubric)}
        viewUrl={rubric.rubricId}
        summary={
          <ScoreSummary
            label="Maximum Possible Score"
            max={MAX_RATING * rubric.questions.length}
            low={rubric.lowThreshold}
            high={rubric.highThreshold}
          />
        }
      />
    </Page>
  )
}
