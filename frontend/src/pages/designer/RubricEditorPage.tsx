import { Alert, Anchor, Button, Group, TextInput } from '@mantine/core'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import Badge from '../../components/Badge'
import ConfirmModal from '../../components/ConfirmModal'
import LogoutButton from '../../components/LogoutButton'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import FormModal, { type FieldDef } from '../../components/FormModal'
import RubricTable from '../../components/RubricTable'
import ScoreSummary from '../../components/ScoreSummary'
import Toolbar from '../../components/Toolbar'
import { ApiError } from '../../services/api'
import {
  addQuestion,
  deleteQuestion,
  duplicateRubric,
  editQuestion,
  editRubric,
  getRubric,
  type Question as ApiQuestion,
  type Rubric,
} from '../../services/rubrics'
import RubricActionDialog, { type RubricAction } from './RubricActionDialog'
import { tableQuestions } from './tableQuestions'

const MAX_RATING = 5

const BACK = { label: 'Back to Rubrics', to: '/designer/rubric' }

const QUESTION_FIELDS: FieldDef[] = [
  { name: 'text', label: 'Question' },
  { name: 'e5', label: 'Guidance for 5' },
  { name: 'e4', label: 'Guidance for 4' },
  { name: 'e3', label: 'Guidance for 3' },
  { name: 'e2', label: 'Guidance for 2' },
  { name: 'e1', label: 'Guidance for 1' },
]

const filledQuestionFields = (question: ApiQuestion): FieldDef[] => [
  { ...QUESTION_FIELDS[0], defaultValue: question.text },
  { ...QUESTION_FIELDS[1], defaultValue: question.explanations['5'] },
  { ...QUESTION_FIELDS[2], defaultValue: question.explanations['4'] },
  { ...QUESTION_FIELDS[3], defaultValue: question.explanations['3'] },
  { ...QUESTION_FIELDS[4], defaultValue: question.explanations['2'] },
  { ...QUESTION_FIELDS[5], defaultValue: question.explanations['1'] },
]

const readQuestionForm = (form: Record<string, string>) => ({
  text: form.text.trim(),
  explanations: {
    '5': form.e5.trim(),
    '4': form.e4.trim(),
    '3': form.e3.trim(),
    '2': form.e2.trim(),
    '1': form.e1.trim(),
  },
})

interface Draft {
  name: string
  low: string
  high: string
}

const savedValues = (rubric: Rubric): Draft => ({
  name: rubric.name,
  low: rubric.lowThreshold === null ? '' : String(rubric.lowThreshold),
  high: rubric.highThreshold === null ? '' : String(rubric.highThreshold),
})

const toThreshold = (value: string) => (value === '' ? null : Number(value))

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; rubric: Rubric }

function errorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return 'Could not load rubric.'
  return err.status === 404 || err.status === 400
    ? 'Rubric not found.'
    : err.message
}

export default function RubricEditorPage() {
  const navigate = useNavigate()
  const { rubricId = '' } = useParams()
  const [result, setResult] = useState<{ rubricId: string; load: Load }>()
  const [action, setAction] = useState<RubricAction>()
  const [duplicating, setDuplicating] = useState(false)
  const [duplicateError, setDuplicateError] = useState<string>()
  const [draftState, setDraftState] = useState<{
    rubricId: string
    values: Draft
  }>()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string>()
  const [addSection, setAddSection] = useState<number>()
  const [editingId, setEditingId] = useState<string>()
  const [deletingId, setDeletingId] = useState<string>()
  const [deletingBusy, setDeletingBusy] = useState(false)
  const load: Load =
    result?.rubricId === rubricId ? result.load : { status: 'loading' }

  useEffect(() => {
    let stale = false
    getRubric(rubricId)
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
  const editable = rubric.state === 'Unpublished'
  const saved = savedValues(rubric)
  const values =
    draftState?.rubricId === rubric.rubricId ? draftState.values : saved
  const dirty =
    values.name.trim() !== saved.name ||
    values.low !== saved.low ||
    values.high !== saved.high

  const updateDraft = (changes: Partial<Draft>) => {
    setSaveError(undefined)
    setDraftState({
      rubricId: rubric.rubricId,
      values: { ...values, ...changes },
    })
  }

  const patchRubric = (id: string, update: (current: Rubric) => Rubric) =>
    setResult((current) =>
      current?.rubricId === id && current.load.status === 'loaded'
        ? {
            rubricId: id,
            load: { status: 'loaded', rubric: update(current.load.rubric) },
          }
        : current,
    )

  const save = () => {
    const id = rubric.rubricId
    const changes = {
      name: values.name.trim(),
      lowThreshold: toThreshold(values.low),
      highThreshold: toThreshold(values.high),
    }
    setSaving(true)
    setSaveError(undefined)
    editRubric(id, changes)
      .then(() => {
        patchRubric(id, (current) => ({ ...current, ...changes }))
        setDraftState((current) =>
          current?.rubricId === id ? undefined : current,
        )
      })
      .catch((err: unknown) =>
        setSaveError(
          err instanceof ApiError ? err.message : 'Could not save changes.',
        ),
      )
      .finally(() => setSaving(false))
  }

  const submitQuestion = async (form: Record<string, string>) => {
    if (addSection === undefined) return
    const id = rubric.rubricId
    const section = addSection
    const { text, explanations } = readQuestionForm(form)
    const { questionId } = await addQuestion(id, section, text, explanations)
    patchRubric(id, (current) => ({
      ...current,
      questions: [
        ...current.questions,
        { questionId, section, text, explanations },
      ],
    }))
    setAddSection(undefined)
  }

  const editingQuestion = rubric.questions.find(
    (q) => q.questionId === editingId,
  )
  const deletingQuestion = rubric.questions.find(
    (q) => q.questionId === deletingId,
  )

  const submitQuestionEdit = async (form: Record<string, string>) => {
    if (!editingQuestion) return
    const id = rubric.rubricId
    const { questionId } = editingQuestion
    const { text, explanations } = readQuestionForm(form)
    await editQuestion(id, questionId, text, explanations)
    patchRubric(id, (current) => ({
      ...current,
      questions: current.questions.map((q) =>
        q.questionId === questionId ? { ...q, text, explanations } : q,
      ),
    }))
    setEditingId(undefined)
  }

  const confirmDeleteQuestion = () => {
    if (!deletingQuestion) return
    const id = rubric.rubricId
    const { questionId } = deletingQuestion
    setDeletingBusy(true)
    setSaveError(undefined)
    deleteQuestion(id, questionId)
      .then(() =>
        patchRubric(id, (current) => ({
          ...current,
          questions: current.questions.filter(
            (q) => q.questionId !== questionId,
          ),
        })),
      )
      .catch((err: unknown) =>
        setSaveError(
          err instanceof ApiError ? err.message : 'Could not delete question.',
        ),
      )
      .finally(() => {
        setDeletingBusy(false)
        setDeletingId(undefined)
      })
  }

  const thresholdInput = (key: 'low' | 'high', label: string) => (
    <TextInput
      display="inline-block"
      w={90}
      size="xs"
      type="number"
      min={0}
      step={1}
      value={values[key]}
      onChange={(event) => updateDraft({ [key]: event.currentTarget.value })}
      aria-label={label}
      placeholder="Not set"
      disabled={saving}
    />
  )

  return (
    <Page width="wide">
      <PageHeader
        back={BACK}
        title={
          editable ? (
            <TextInput
              size="md"
              w={{ base: 240, sm: 520 }}
              value={values.name}
              onChange={(event) =>
                updateDraft({ name: event.currentTarget.value })
              }
              aria-label="Rubric name"
              maxLength={200}
              disabled={saving}
            />
          ) : (
            rubric.name
          )
        }
        badge={<Badge value={rubric.state} />}
        meta={
          <>
            {rubric.publishDate
              ? `Published ${rubric.publishDate}`
              : 'Not published yet'}
            {editable && dirty && <> &middot; Unsaved changes</>}
          </>
        }
        right={<LogoutButton role="designer" />}
      />

      <Toolbar>
        <Group gap="xs">
          {rubric.state === 'Published' && (
            <Button
              variant="default"
              onClick={() =>
                navigate(`/designer/rubric/${rubric.rubricId}/view`)
              }
            >
              View Read-only
            </Button>
          )}
          <Button
            variant="default"
            loading={duplicating}
            onClick={() => {
              setDuplicating(true)
              setDuplicateError(undefined)
              setSaveError(undefined)
              duplicateRubric(rubric.rubricId)
                .then((copy) => navigate(`/designer/rubric/${copy.rubricId}`))
                .catch((err: unknown) =>
                  setDuplicateError(
                    err instanceof ApiError
                      ? err.message
                      : 'Could not duplicate rubric.',
                  ),
                )
                .finally(() => setDuplicating(false))
            }}
          >
            Duplicate
          </Button>
        </Group>
        <Group gap="xs">
          {editable && (
            <>
              <Button
                variant={dirty ? 'filled' : 'default'}
                disabled={!dirty || !values.name.trim()}
                loading={saving}
                onClick={save}
              >
                Save Changes
              </Button>
              <Button
                variant={dirty ? 'default' : 'filled'}
                disabled={dirty || saving}
                title={
                  dirty ? 'Save your changes before publishing' : undefined
                }
                onClick={() => setAction('publish')}
              >
                Publish
              </Button>
            </>
          )}
          {/* auth on important actions? if im reading the payloads right -268 */}
          {rubric.state === 'Published' && (
            <Button color="yellow" onClick={() => setAction('deprecate')}>
              Deprecate Rubric
            </Button>
          )}
          {rubric.state === 'Unpublished' && (
            <Button color="red" onClick={() => setAction('delete')}>
              Delete Rubric
            </Button>
          )}
        </Group>
      </Toolbar>

      {duplicateError && (
        <Alert color="red" role="alert" mb="sm">
          {duplicateError}
        </Alert>
      )}
      {saveError && (
        <Alert color="red" role="alert" mb="sm">
          {saveError}
        </Alert>
      )}
      {!editable && !rubric.replacementRubricId && (
        <Alert color="yellow" mb="sm">
          {rubric.state === 'Published'
            ? 'Published rubrics cannot be edited. Duplicate it to make changes.'
            : 'Deprecated rubrics cannot be edited.'}
        </Alert>
      )}
      {rubric.replacementRubricId && (
        <Alert color="yellow" mb="sm" role="status">
          This rubric is deprecated. Use{' '}
          <Anchor
            component={Link}
            to={`/designer/rubric/${rubric.replacementRubricId}`}
          >
            {rubric.replacementRubricId}
          </Anchor>{' '}
          instead.
        </Alert>
      )}

      <RubricTable
        mode={editable ? 'edit' : 'view'}
        questions={tableQuestions(rubric)}
        viewUrl={rubric.rubricId}
        onAddQuestion={setAddSection}
        onEditQuestion={setEditingId}
        onDeleteQuestion={setDeletingId}
        summary={
          <ScoreSummary
            label="Maximum Possible Score"
            max={MAX_RATING * rubric.questions.length}
            low={editable ? toThreshold(values.low) : rubric.lowThreshold}
            high={editable ? toThreshold(values.high) : rubric.highThreshold}
            lowInput={
              editable ? thresholdInput('low', 'Low threshold') : undefined
            }
            highInput={
              editable ? thresholdInput('high', 'High threshold') : undefined
            }
          />
        }
      />

      {addSection !== undefined && (
        <FormModal
          open
          title={`Add Question to Section ${addSection}`}
          fields={QUESTION_FIELDS}
          submitLabel="Add Question"
          onClose={() => setAddSection(undefined)}
          onSubmit={submitQuestion}
        />
      )}
      {editingQuestion && (
        <FormModal
          key={editingQuestion.questionId}
          open
          title="Edit Question"
          fields={filledQuestionFields(editingQuestion)}
          submitLabel="Save Question"
          onClose={() => setEditingId(undefined)}
          onSubmit={submitQuestionEdit}
        />
      )}
      {deletingQuestion && (
        <ConfirmModal
          open
          title="Delete Question"
          confirmLabel={deletingBusy ? 'Deleting...' : 'Delete Question'}
          danger
          busy={deletingBusy}
          onClose={() => {
            if (!deletingBusy) setDeletingId(undefined)
          }}
          onConfirm={confirmDeleteQuestion}
        >
          Delete &ldquo;{deletingQuestion.text}&rdquo;? This cannot be undone.
        </ConfirmModal>
      )}

      {action && (
        <RubricActionDialog
          rubric={rubric}
          action={action}
          onCancel={() => setAction(undefined)}
          onDone={(changes) => {
            if (action === 'delete') {
              navigate('/designer/rubric')
              return
            }
            setAction(undefined)
            setResult({
              rubricId,
              load: { status: 'loaded', rubric: { ...rubric, ...changes } },
            })
          }}
        />
      )}
    </Page>
  )
}
