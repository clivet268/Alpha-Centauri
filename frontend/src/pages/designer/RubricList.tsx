import {
  Alert,
  Anchor,
  Button,
  Code,
  Group,
  Pagination,
  Paper,
  Select,
  Table,
  Text,
} from '@mantine/core'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import Badge from '../../components/Badge.tsx'
import LogoutButton from '../../components/LogoutButton.tsx'
import Page from '../../components/Page.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import Toolbar from '../../components/Toolbar.tsx'
import { ApiError } from '../../services/api.ts'
import {
  listRubrics,
  type RubricPage,
  type RubricStateFilter as StateFilter,
} from '../../services/rubrics.ts'

const PAGE_SIZE = 20

const STATE_FILTERS: StateFilter[] = [
  'Published',
  'Unpublished',
  'Deprecated',
  'All',
]

const DEFAULT_FILTER: StateFilter = 'Published'

function parseFilter(value: string | null): StateFilter {
  return STATE_FILTERS.find((f) => f === value) ?? DEFAULT_FILTER
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; data: RubricPage }

function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Could not load rubrics.'
}

function RubricList() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = Number(searchParams.get('page'))
  const currentPage =
    Number.isInteger(requested) && requested >= 1 ? requested : 1
  const offset = (currentPage - 1) * PAGE_SIZE
  const stateFilter = parseFilter(searchParams.get('state'))

  const goTo = (page: number, state: StateFilter = stateFilter) =>
    setSearchParams({ page: String(page), state })

  const key = `${offset}|${stateFilter}`
  const [result, setResult] = useState<{ key: string; load: Load }>()
  const load: Load = result?.key === key ? result.load : { status: 'loading' }

  useEffect(() => {
    let stale = false
    const key = `${offset}|${stateFilter}`
    listRubrics(PAGE_SIZE, offset, stateFilter)
      .then((data) => {
        if (!stale) setResult({ key, load: { status: 'loaded', data } })
      })
      .catch((err: unknown) => {
        if (!stale) {
          setResult({
            key,
            load: { status: 'error', message: errorMessage(err) },
          })
        }
      })
    return () => {
      stale = true
    }
  }, [offset, stateFilter])

  return (
    <Page>
      <PageHeader
        back={{ label: 'Back to Home', to: '/' }}
        title="Rubrics"
        right={<LogoutButton role="designer" />}
      />
      <Toolbar>
        <Select
          label="Status"
          w={200}
          data={STATE_FILTERS}
          value={stateFilter}
          allowDeselect={false}
          onChange={(value) => goTo(1, parseFilter(value))}
        />
        <Button onClick={() => navigate('/designer/rubric/new')}>
          New Rubric
        </Button>
      </Toolbar>
      <RubricRows
        load={load}
        stateFilter={stateFilter}
        currentPage={currentPage}
        goTo={goTo}
      />
    </Page>
  )
}

function RubricRows({
  load,
  stateFilter,
  currentPage,
  goTo,
}: {
  load: Load
  stateFilter: StateFilter
  currentPage: number
  goTo: (page: number) => void
}) {
  if (load.status === 'loading') {
    return (
      <Text c="dimmed" ta="center" p="lg">
        Loading rubrics...
      </Text>
    )
  }
  if (load.status === 'error') {
    return (
      <Alert color="red" role="alert">
        {load.message}
      </Alert>
    )
  }

  const { rubrics, page } = load.data
  const totalPages = Math.max(1, Math.ceil(page.totalCount / page.limit))

  return (
    <Paper withBorder p="sm">
      <Table.ScrollContainer minWidth={700}>
        <Table highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Rubric ID</Table.Th>
              <Table.Th>State</Table.Th>
              <Table.Th>Publish Date</Table.Th>
              <Table.Th>Questions</Table.Th>
              <Table.Th>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rubrics.map((rubric) => (
              <Table.Tr key={rubric.rubricId}>
                <Table.Td>
                  <Anchor
                    component={Link}
                    fw={600}
                    to={`/designer/rubric/${rubric.rubricId}`}
                  >
                    {rubric.name}
                  </Anchor>
                </Table.Td>
                <Table.Td>
                  <Code>{rubric.rubricId}</Code>
                </Table.Td>
                <Table.Td>
                  <Badge value={rubric.state} />
                </Table.Td>
                <Table.Td>
                  {rubric.publishDate ?? (
                    <Text span c="dimmed" size="sm">
                      Not published
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>{rubric.questionCount}</Table.Td>
                <Table.Td>
                  <Group gap="md" wrap="nowrap">
                    <Anchor
                      component={Link}
                      to={`/designer/rubric/${rubric.rubricId}`}
                    >
                      {rubric.state === 'Unpublished' ? 'Edit' : 'Open'}
                    </Anchor>
                    {rubric.state === 'Published' && (
                      <Anchor
                        component={Link}
                        to={`/designer/rubric/${rubric.rubricId}/view`}
                      >
                        View
                      </Anchor>
                    )}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
            {rubrics.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6} ta="center" c="dimmed" py="lg">
                  {stateFilter === 'All'
                    ? 'No rubrics.'
                    : `No ${stateFilter.toLowerCase()} rubrics.`}
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Group justify="space-between" pt="sm">
        <Text size="sm" c="dimmed">
          {page.totalCount} {page.totalCount === 1 ? 'rubric' : 'rubrics'}
        </Text>
        <Pagination total={totalPages} value={currentPage} onChange={goTo} />
      </Group>
    </Paper>
  )
}

export default RubricList
