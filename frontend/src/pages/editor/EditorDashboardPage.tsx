import {
  Accordion,
  Alert,
  Badge as CountBadge,
  Button,
  Code,
  Divider,
  Grid,
  Group,
  Pagination,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Title,
} from '@mantine/core'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import ConfirmModal from '../../components/ConfirmModal'
import FormModal from '../../components/FormModal'
import Badge from '../../components/Badge'
import LogoutButton from '../../components/LogoutButton'
import ListTable from '../../components/ListTable'
import Modal from '../../components/Modal'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import { ApiError } from '../../services/api'
import {
  getDashboard,
  toRubricQuestions,
  type Dashboard,
  type DashboardAssignment,
  type DashboardIssue,
  type DashboardPaper,
} from '../../services/journals'
import { createIssue, deleteIssue } from '../../services/issue'
import {
  clearStoredJournalId,
  getStoredJournalId,
  setStoredJournalId,
} from '../../services/session'
import { addPaper, withdrawPaper } from '../../services/paper.ts'
import { assignReviewer, withdrawReviewer } from '../../services/reviewer.ts'

const ISSUES_PER_PAGE = 10
const BACK = { label: 'Back to Home', to: '/' }
const MAX_RATING = 5

type Popup =
  | 'createIssue'
  | 'deleteIssue'
  | 'addPaper'
  | 'withdrawPaper'
  | 'closePaper'
  | 'assign'
  | 'unassign'
  | 'url'
  | null

// Outcome of the latest finished request.
interface Result {
  data?: Dashboard
  error?: string
}

export default function EditorDashboardPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // RequireEditor only renders this page when one of these is set.
  const journalId = (searchParams.get('journalId') ?? getStoredJournalId())!

  // Bump to refetch. Call reload() after any action that changes journal data.
  const [reloads, setReloads] = useState(0)
  const reload = () => setReloads((n) => n + 1)

  const [result, setResult] = useState<Result>()
  const [issuePage, setIssuePage] = useState(1)
  const [selectedIssueId, setSelectedIssueId] = useState<string>()
  const [selectedPaperId, setSelectedPaperId] = useState<string>()
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>()
  //const [isDeleting, setIsDeleting] = useState(false)
  const [popup, setPopup] = useState<Popup>(null)
  const close = () => setPopup(null)

  const data = result?.data
  const error = result?.error

  // If issues disappear and the requested page no longer exists, show the last one.
  const totalPages = data
    ? Math.max(1, Math.ceil(data.page.totalCount / data.page.limit))
    : Infinity
  const currentPage = Math.min(issuePage, totalPages)
  const offset = (currentPage - 1) * ISSUES_PER_PAGE

  useEffect(() => {
    setStoredJournalId(journalId)
  }, [journalId])

  useEffect(() => {
    getDashboard(journalId, ISSUES_PER_PAGE, offset)
      .then((data) => setResult({ data }))
      .catch((err: unknown) =>
        setResult({
          error:
            err instanceof ApiError ? err.message : 'Could not load dashboard.',
        }),
      )
  }, [journalId, offset, reloads])

  if (!data && !error) {
    return (
      <Page width="wide">
        <PageHeader back={BACK} title="Loading dashboard..." />
      </Page>
    )
  }
  if (!data) {
    return (
      <Page width="wide">
        <PageHeader back={BACK} title="Journal dashboard" />
        <Alert color="red" role="alert">
          {error}
        </Alert>
        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={reload}>
            Try Again
          </Button>
          <Button
            variant="default"
            onClick={() => {
              clearStoredJournalId()
              navigate('/editor/login')
            }}
          >
            Back to Login
          </Button>
        </Group>
      </Page>
    )
  }

  const { journal, rubrics, issues, page } = data

  // Selections fall back to the first row, so a refresh or page change never leaves
  // a selection pointing at something that is no longer there.
  const selectedIssue: DashboardIssue | undefined =
    issues.find((i) => i.issueId === selectedIssueId) ?? issues[0]
  const papers = selectedIssue?.papers ?? []
  const selectedPaper =
    papers.find((p) => p.paperId === selectedPaperId) ?? papers[0]
  const assignments = selectedPaper?.assignments ?? []
  const selectedAssignment =
    assignments.find((a) => a.assignmentId === selectedAssignmentId) ??
    assignments[0]

  const shownPage = Math.floor(page.offset / page.limit) + 1

  const issueLabel: string = selectedIssue
    ? `${selectedIssue.issueId} (Vol ${selectedIssue.volume}, No ${selectedIssue.number})`
    : '(no issue selected)'
  const paperLabel = selectedPaper
    ? `${selectedPaper.paperId} (${selectedPaper.title})`
    : '(no paper selected)'

  return (
    <Page width="wide">
      {/* auth on important actions? if im reading the payloads right -268 */}
      <PageHeader
        back={BACK}
        title={journal.name}
        meta={
          <>
            Journal Editor Dashboard &middot; <Code>{journal.journalId}</Code>
          </>
        }
        right={
          <>
            <Button variant="default" onClick={reload}>
              Refresh
            </Button>
            <Button color="red">Unregister Journal</Button>
            <LogoutButton role="editor" />
          </>
        }
      />

      <Grid mb="md" align="flex-start">
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Panel
            title="Issues"
            count={page.totalCount}
            action={
              <Button size="xs" onClick={() => setPopup('createIssue')}>
                New Issue
              </Button>
            }
            scroll
            footer={
              <>
                <Pagination
                  size="sm"
                  siblings={0}
                  total={totalPages}
                  value={shownPage}
                  onChange={setIssuePage}
                />
                <Button
                  color="red"
                  size="xs"
                  disabled={!selectedIssue}
                  onClick={() => setPopup('deleteIssue')}
                >
                  Delete Issue
                </Button>
              </>
            }
          >
            <ListTable<DashboardIssue>
              rows={issues}
              empty="No issues yet."
              selectedRows={
                selectedIssue ? [issues.indexOf(selectedIssue)] : []
              }
              onRowClick={(i) => {
                setSelectedIssueId(i.issueId)
                setSelectedPaperId(undefined)
                setSelectedAssignmentId(undefined)
              }}
              columns={[
                {
                  header: 'Issue',
                  render: (i) => (
                    <>
                      Vol {i.volume}, No {i.number}
                      <SubId>{i.issueId}</SubId>
                    </>
                  ),
                },
                { header: 'Papers', render: (i) => i.papers.length },
              ]}
            />
          </Panel>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Panel
            title="Papers"
            count={papers.length}
            action={
              <Button
                size="xs"
                disabled={!selectedIssue}
                onClick={() => setPopup('addPaper')}
              >
                Add Paper
              </Button>
            }
            footer={
              <>
                <Text size="sm" c="dimmed" truncate miw={0} flex={1}>
                  {selectedPaper
                    ? selectedPaper.reference
                    : 'No paper selected'}
                </Text>
                <Group gap="xs">
                  <Button
                    variant="default"
                    size="xs"
                    disabled={!selectedPaper}
                    onClick={() => setPopup('closePaper')}
                  >
                    Close
                  </Button>
                  <Button
                    color="red"
                    size="xs"
                    disabled={!selectedPaper}
                    onClick={() => setPopup('withdrawPaper')}
                  >
                    Withdraw
                  </Button>
                </Group>
              </>
            }
          >
            <ListTable<DashboardPaper>
              rows={papers}
              empty={
                selectedIssue ? 'No papers in this issue.' : 'Select an issue.'
              }
              selectedRows={
                selectedPaper ? [papers.indexOf(selectedPaper)] : []
              }
              onRowClick={(p) => {
                setSelectedPaperId(p.paperId)
                setSelectedAssignmentId(undefined)
              }}
              columns={[
                {
                  header: 'Paper',
                  render: (p) => (
                    <>
                      {p.title}
                      <SubId>{p.paperId}</SubId>
                    </>
                  ),
                },
                {
                  header: 'Reviewers',
                  render: (p) => p.assignments.length,
                },
              ]}
            />
          </Panel>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          <Panel
            title="Reviewers"
            count={selectedPaper?.assignments.length ?? 0}
            action={
              <Button
                size="xs"
                disabled={!selectedPaper}
                onClick={() => setPopup('assign')}
              >
                Assign Reviewer
              </Button>
            }
            footer={
              <>
                <Group gap="xs">
                  <Button
                    variant="default"
                    size="xs"
                    disabled={!selectedAssignment}
                    onClick={() => setPopup('url')}
                  >
                    Generate RubricURL
                  </Button>
                  <Button
                    variant="default"
                    size="xs"
                    disabled={!selectedAssignment}
                    onClick={() => navigate('/editor/review')}
                  >
                    Read Review
                  </Button>
                </Group>
                <Button
                  color="red"
                  size="xs"
                  disabled={!selectedAssignment}
                  onClick={() => setPopup('unassign')}
                >
                  Unassign
                </Button>
              </>
            }
          >
            <ListTable<DashboardAssignment>
              rows={assignments}
              empty={
                selectedPaper ? 'No reviewers assigned.' : 'Select a paper.'
              }
              selectedRows={
                selectedAssignment
                  ? [assignments.indexOf(selectedAssignment)]
                  : []
              }
              onRowClick={(a) => setSelectedAssignmentId(a.assignmentId)}
              columns={[
                {
                  header: 'Reviewer',
                  render: (a) => (
                    <>
                      {a.reviewerEmail}
                      <SubId>{a.assignmentId}</SubId>
                    </>
                  ),
                },
                { header: 'Deadline', render: (a) => a.deadline },
                { header: 'Status', render: (a) => <Badge value={a.status} /> },
              ]}
            />
          </Panel>
        </Grid.Col>
      </Grid>

      <Stack component="section" gap="xs">
        <Group gap={6}>
          <Title order={4}>Journal rubrics</Title>
          <CountBadge variant="light" color="gray" circle>
            {rubrics.length}
          </CountBadge>
        </Group>
        {rubrics.length === 0 && (
          <Text size="sm" c="dimmed">
            No rubric is linked to this journal.
          </Text>
        )}
        <Accordion
          variant="contained"
          multiple
          styles={{
            item: { backgroundColor: 'var(--mantine-color-body)' },
            control: { backgroundColor: 'transparent' },
          }}
        >
          {rubrics.map((rubric, i) => {
            const questions = toRubricQuestions(rubric)
            return (
              <Accordion.Item key={rubric.rubricId} value={rubric.rubricId}>
                <Accordion.Control>
                  <Group gap="sm">
                    <Text size="xs" c="dimmed">
                      {i === 0 ? 'Adopted' : 'Replacement'}
                    </Text>
                    <Text fw={600}>{rubric.name}</Text>
                    <Badge value={rubric.state} />
                  </Group>
                </Accordion.Control>
                <Accordion.Panel>
                  <RubricTable
                    mode="view"
                    questions={questions}
                    viewUrl={rubric.rubricId}
                    summary={
                      <ScoreSummary
                        label="Maximum Possible Score"
                        max={MAX_RATING * questions.length}
                        low={rubric.lowThreshold}
                        high={rubric.highThreshold}
                      />
                    }
                  />
                </Accordion.Panel>
              </Accordion.Item>
            )
          })}
        </Accordion>
      </Stack>

      {/* Popups. Only Create Issue calls the API so far; as others get endpoints,
          call reload() on success so the tables above pick up the change. */}
      <FormModal
        open={popup === 'createIssue'}
        title="Create Issue"
        fields={[
          { name: 'volume', label: 'Volume', type: 'number' },
          { name: 'number', label: 'Number', type: 'number' },
        ]}
        onClose={close}
        onSubmit={async ({ volume, number }) => {
          await createIssue(journalId, Number(volume), Number(number))
          close()
          reload()
        }}
      />
      <ConfirmModal
        open={popup === 'deleteIssue'}
        title="Delete Issue"
        confirmLabel="Delete"
        danger
        onClose={close}
        onConfirm={async ( ) => {
          try {
            await deleteIssue(selectedIssue.issueId)
            close()
            reload()
          } catch (e) {


          }
        }}
      >
        Delete issue {issueLabel}?
      </ConfirmModal>
      <FormModal
        open={popup === 'addPaper'}
        title={`Add Paper to Issue ${selectedIssue?.issueId ?? ''}`}
        fields={[
          { name: 'paperTitle', label: 'Title' },
          { name: 'paperDoi', label: 'URL' },
        ]}
        onClose={close}
        onSubmit ={async ({ paperTitle, paperDoi }) => {
          await addPaper(selectedIssue.issueId, String(paperTitle), String(paperDoi))
          close()
          reload()
        }}
      />
      <ConfirmModal
        open={popup === 'withdrawPaper'}
        title="Withdraw Paper"
        confirmLabel="Withdraw"
        danger
        onClose={close}
        onConfirm={ async ( ) => {
          await withdrawPaper( selectedPaper.paperId )
          close()
          reload()
        }}
      >
        Withdraw paper {paperLabel}?
      </ConfirmModal>
      <ConfirmModal
        open={popup === 'closePaper'}
        title="Close Paper"
        confirmLabel="Close Paper"
        onClose={close}
        onConfirm={ async ( ) => {
          let x = selectedPaper.assignments.length
          const completedCount = selectedPaper.assignments.filter(
            (assignment) => assignment.status === 'Completed'
          ).length;

          if(completedCount === 1){
            for (const assignment of selectedPaper.assignments) {
              await withdrawReviewer(assignment.assignmentId)
            }
          }

          await withdrawPaper(selectedPaper.paperId)
          close()
          reload()
        }}
      >
        Close paper {paperLabel}? Reviewers can no longer update answers.
      </ConfirmModal>
      <FormModal
        open={popup === 'assign'}
        title={`Assign Reviewer to Paper ${selectedPaper?.paperId ?? ''}`}
        submitLabel="Assign"
        fields={[
          { name: 'reviewerEmail', label: 'Reviewer Email', type: 'email' },
          { name: 'deadline', label: 'Deadline', type: 'date' },
        ]}
        onClose={close}
        onSubmit={ async ({ reviewerEmail, deadline }) => {
          await assignReviewer( selectedPaper.paperId, reviewerEmail, deadline)
          close()
          reload()
        }}
      />
      <ConfirmModal
        open={popup === 'unassign'}
        title="Unassign Reviewer"
        confirmLabel="Unassign"
        danger
        onClose={close}
        onConfirm={async ( ) => {
          await withdrawReviewer( selectedAssignment.assignmentId )
          close()
          reload()
        }}
      >
        {selectedAssignment
          ? `Unassign ${selectedAssignment.reviewerEmail} (${selectedAssignment.assignmentId}) from paper ${selectedPaper?.paperId}?`
          : 'No reviewer selected.'}
      </ConfirmModal>
      <Modal
        open={popup === 'url'}
        title="RubricURL for assignment as_e1d3 (rev1@uni.edu)"
        onClose={close}
      >
        <Text mb="sm">Send both to the reviewer. The PIN is shown once.</Text>
        <Text size="sm" fw={600}>
          RubricURL:
        </Text>
        <Code block mb="sm">
          https://raser.example/review/as_e1d3
        </Code>
        <Text size="sm" fw={600}>
          PIN:
        </Text>
        <Code block>482915</Code>
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={close}>
            Close
          </Button>
          <Button>Copy</Button>
        </Group>
      </Modal>
    </Page>
  )
}

function SubId({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" c="dimmed" ff="monospace" fw={400}>
      {children}
    </Text>
  )
}

interface PanelProps {
  title: string
  count: number
  action: ReactNode
  footer: ReactNode
  scroll?: boolean
  children: ReactNode
}

function Panel({ title, count, action, footer, scroll, children }: PanelProps) {
  return (
    <Paper withBorder>
      <Group justify="space-between" px="md" py="sm">
        <Group gap={6}>
          <Title order={4}>{title}</Title>
          <CountBadge variant="light" color="gray" circle>
            {count}
          </CountBadge>
        </Group>
        {action}
      </Group>
      <Divider />
      <ScrollArea.Autosize mah={scroll ? '50vh' : undefined} mih={300}>
        {children}
      </ScrollArea.Autosize>
      <Divider />
      <Group justify="space-between" wrap="wrap" gap="xs" px="md" py="sm">
        {footer}
      </Group>
    </Paper>
  )
}