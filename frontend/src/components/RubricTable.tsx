import {
  Anchor,
  Badge,
  Blockquote,
  Button,
  Code,
  Group,
  Paper,
  Radio,
  Stack,
  Table,
  Text,
  Textarea,
} from '@mantine/core'
import { Fragment, useState, type ReactNode } from 'react'
import { RATINGS, type Answer, type Question, type Rating } from '../types'

export type RubricTableMode = 'view' | 'edit' | 'answer' | 'review'

const SECTION_NAMES = [
  'Introduction',
  'Materials & Sourcing',
  'Methodology & Reproducibility',
  'Replication, Risk of Bias & Statistics',
  'Reporting & Transparency',
]

const RATING_HEADERS = ['Max', '4', '3', '2', 'Min']

const RATING_COLORS: Record<Rating, string> = {
  5: 'green',
  4: 'lime',
  3: 'yellow',
  2: 'orange',
  1: 'red',
}

interface RubricTableProps {
  mode: RubricTableMode
  questions: Question[]
  answers?: Answer[]
  viewUrl: string
  onAddQuestion?: (section: number) => void
  onEditQuestion?: (questionId: string) => void
  onDeleteQuestion?: (questionId: string) => void
  // answer mode only:
  /** Called when the reviewer presses "Update Answer" on one row. rating is null if none is picked yet. */
  onSaveAnswer?: (
    questionId: string,
    rating: Rating | null,
    text: string,
  ) => void
  /** Question currently being saved. While set, every Update Answer button is disabled (one update at a time). */
  savingQuestionId?: string | null
  /** Completed review: show the answers but allow no changes. */
  readOnly?: boolean
  /** Shown under the table, inside the same container (e.g. the score summary). */
  summary?: ReactNode
}

export default function RubricTable({
  mode,
  questions,
  answers = [],
  viewUrl,
  onAddQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onSaveAnswer,
  savingQuestionId = null,
  readOnly = false,
  summary,
}: RubricTableProps) {
  const hasActionColumn = mode === 'edit' || mode === 'answer'
  const columnCount = hasActionColumn ? 8 : 7
  let questionNumber = 0

  return (
    <Paper p="xs">
      {viewUrl && (
        <Group gap="sm" mb="xs">
          <Text size="xs" fw={600} c="dimmed">
            {mode === 'answer' || mode === 'review' ? 'Paper' : 'Rubric ID'}
          </Text>
          {/^https?:\/\//.test(viewUrl) ? (
            <Anchor href={viewUrl} target="_blank" rel="noreferrer">
              {viewUrl}
            </Anchor>
          ) : (
            <Code>{viewUrl}</Code>
          )}
        </Group>
      )}
      <Table withTableBorder withColumnBorders stickyHeader>
        <Table.Thead>
          <Table.Tr>
            <Table.Th w="20%">Criterion</Table.Th>
            {RATING_HEADERS.map((h) => (
              <Table.Th key={h} w={56} ta="center">
                {h}
              </Table.Th>
            ))}
            <Table.Th>Score Guidance</Table.Th>
            {hasActionColumn && <Table.Th w={130} />}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          <Table.Tr>
            <Table.Td colSpan={columnCount}>
              Description of the scoring system
            </Table.Td>
          </Table.Tr>
          {SECTION_NAMES.map((name, i) => (
            <Fragment key={name}>
              <Table.Tr bg="var(--mantine-color-default-hover)">
                <Table.Td colSpan={columnCount} fw={700}>
                  {name}
                </Table.Td>
              </Table.Tr>
              {questions
                .filter((q) => q.section === i + 1)
                .sort((a, b) => a.position - b.position)
                .map((q) => {
                  questionNumber++
                  return (
                    <QuestionRows
                      key={q.questionId}
                      mode={mode}
                      question={q}
                      answer={answers.find(
                        (a) => a.questionId === q.questionId,
                      )}
                      number={questionNumber}
                      columnCount={columnCount}
                      onEdit={onEditQuestion}
                      onDelete={onDeleteQuestion}
                      onSaveAnswer={onSaveAnswer}
                      savingQuestionId={savingQuestionId}
                      readOnly={readOnly}
                    />
                  )
                })}
              {mode === 'edit' && (
                <Table.Tr>
                  <Table.Td colSpan={columnCount}>
                    <Button
                      variant="default"
                      size="xs"
                      fullWidth
                      onClick={() => onAddQuestion?.(i + 1)}
                    >
                      Add Question
                    </Button>
                  </Table.Td>
                </Table.Tr>
              )}
            </Fragment>
          ))}
        </Table.Tbody>
      </Table>
      {summary}
    </Paper>
  )
}

function QuestionRows({
  mode,
  question: q,
  answer,
  number,
  columnCount,
  onEdit,
  onDelete,
  onSaveAnswer,
  savingQuestionId,
  readOnly,
}: {
  mode: RubricTableMode
  question: Question
  answer?: Answer
  number: number
  columnCount: number
  onEdit?: (questionId: string) => void
  onDelete?: (questionId: string) => void
  onSaveAnswer?: RubricTableProps['onSaveAnswer']
  savingQuestionId: string | null
  readOnly: boolean
}) {
  // Draft values for answer mode; only sent to the server when "Update Answer" is pressed.
  const [rating, setRating] = useState<Rating | null>(answer?.rating ?? null)
  const [text, setText] = useState(answer?.text ?? '')
  // Line to highlight: the reviewer's pick (review) or the current draft pick (answer).
  const activeRating = mode === 'review' ? answer?.rating : rating
  const saved =
    answer !== undefined && answer.rating === rating && answer.text === text

  return (
    <>
      <Table.Tr>
        <Table.Td>{q.text}</Table.Td>

        {RATINGS.map((r) => {
          const picked = mode === 'review' && answer?.rating === r
          return (
            <Table.Td
              key={r}
              ta="center"
              bg={`var(--mantine-color-${RATING_COLORS[r]}-light)`}
              c={`${RATING_COLORS[r]}.9`}
            >
              {mode === 'answer' ? (
                <Stack component="label" gap={4} align="center">
                  {r}
                  <Radio
                    name={`q${number}`}
                    value={String(r)}
                    aria-label={`Score ${r}`}
                    checked={rating === r}
                    disabled={readOnly}
                    onChange={() => setRating(r)}
                  />
                </Stack>
              ) : picked ? (
                <Badge circle size="lg" color={RATING_COLORS[r]}>
                  {r}
                </Badge>
              ) : (
                r
              )}
            </Table.Td>
          )
        })}

        <Table.Td>
          <Stack gap={2}>
            {q.explanations.map((line, i) =>
              line ? (
                <Group
                  key={RATINGS[i]}
                  gap={6}
                  wrap="nowrap"
                  align="flex-start"
                  px={4}
                  bg={
                    activeRating === RATINGS[i]
                      ? 'var(--mantine-primary-color-light)'
                      : undefined
                  }
                >
                  <Text
                    span
                    fw={700}
                    size="sm"
                    w={14}
                    ta="center"
                    c={activeRating === RATINGS[i] ? undefined : 'dimmed'}
                  >
                    {RATINGS[i]}
                  </Text>
                  <Text span size="sm">
                    {line}
                  </Text>
                </Group>
              ) : null,
            )}
          </Stack>
        </Table.Td>

        {mode === 'edit' && (
          <Table.Td>
            <Stack gap={4}>
              <Button
                variant="default"
                size="xs"
                title="Edit this question"
                onClick={() => onEdit?.(q.questionId)}
              >
                Edit
              </Button>
              <Button
                color="red"
                size="xs"
                title="Delete this question"
                onClick={() => onDelete?.(q.questionId)}
              >
                Delete
              </Button>
            </Stack>
          </Table.Td>
        )}
        {mode === 'answer' && (
          <Table.Td>
            <Button
              variant="default"
              size="xs"
              fullWidth
              title="Save my answer for this question"
              disabled={readOnly || savingQuestionId !== null}
              loading={savingQuestionId === q.questionId}
              onClick={() => onSaveAnswer?.(q.questionId, rating, text)}
            >
              Update Answer
            </Button>
            {!readOnly && (
              <Text
                size="xs"
                ta="center"
                mt={6}
                c={saved ? 'green.8' : 'dimmed'}
                fw={saved ? 600 : undefined}
              >
                {saved ? 'Saved' : answer ? 'Unsaved changes' : 'Not saved'}
              </Text>
            )}
          </Table.Td>
        )}
      </Table.Tr>

      {mode === 'answer' && (
        <Table.Tr>
          <Table.Td colSpan={columnCount}>
            <Textarea
              label="Comment on this question (required)"
              name={`c${number}`}
              required
              autosize
              minRows={2}
              placeholder="Explain your score"
              value={text}
              readOnly={readOnly}
              onChange={(e) => setText(e.currentTarget.value)}
            />
          </Table.Td>
        </Table.Tr>
      )}
      {mode === 'review' && (
        <Table.Tr>
          <Table.Td colSpan={columnCount}>
            <Blockquote cite="Reviewer comment" p="sm" fz="sm">
              {answer?.text}
            </Blockquote>
          </Table.Td>
        </Table.Tr>
      )}
    </>
  )
}
