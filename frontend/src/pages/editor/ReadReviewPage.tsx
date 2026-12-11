import { Alert } from '@mantine/core'
import Badge from '../../components/Badge'
import InfoBar from '../../components/InfoBar'
import LogoutButton from '../../components/LogoutButton'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import {
  SAMPLE_VIEW_URL,
  completedAnswers,
  sampleQuestions,
} from '../../data/sampleData'

export default function ReadReviewPage() {
  return (
    <Page width="wide">
      <PageHeader
        back={{ label: 'Back to Dashboard', to: '/editor/dashboard' }}
        title="Sample paper title"
        badge={<Badge value="Completed" />}
        right={<LogoutButton role="editor" />}
      />
      <InfoBar
        items={[
          { label: 'Paper', value: 'pp_7c90', mono: true },
          { label: 'Assignment', value: 'as_e1d3', mono: true },
          { label: 'Reviewer', value: 'rev1@uni.edu' },
          { label: 'Completed', value: '2026-10-28' },
        ]}
      />
      <Alert color="yellow" mb="sm">
        Read-only. The reviewer's chosen score is highlighted and their comment
        shown under each question.
      </Alert>
      <RubricTable
        mode="review"
        questions={sampleQuestions}
        answers={completedAnswers}
        viewUrl={SAMPLE_VIEW_URL}
        summary={
          <ScoreSummary
            label="Total Score Given"
            score={35}
            max={50}
            low={40}
            high={55}
            quality="Moderate"
          />
        }
      />
    </Page>
  )
}
