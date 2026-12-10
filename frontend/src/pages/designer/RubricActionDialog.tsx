import { Alert, Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import Modal from '../../components/Modal.tsx'
import {
  deleteRubric,
  deprecateRubric,
  publishRubric,
  type Rubric,
} from '../../services/rubrics.ts'

export type RubricAction = 'publish' | 'deprecate' | 'delete'

const TITLES: Record<RubricAction, string> = {
  publish: 'Publish rubric',
  deprecate: 'Deprecate rubric',
  delete: 'Delete rubric',
}

const SUBMIT_LABELS: Record<RubricAction, string> = {
  publish: 'Publish',
  deprecate: 'Deprecate',
  delete: 'Delete',
}

interface Props {
  rubric: Rubric
  action: RubricAction
  onDone: (changes: Partial<Rubric>) => void
  onCancel: () => void
}

function RubricActionDialog({ rubric, action, onDone, onCancel }: Props) {
  const [replacementRubricId, setReplacementRubricId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function run(): Promise<Partial<Rubric>> {
    if (action === 'publish') {
      const { publishDate } = await publishRubric(rubric.rubricId)
      return { state: 'Published', publishDate }
    }
    if (action === 'delete') {
      await deleteRubric(rubric.rubricId)
      return {}
    }
    const replacement = replacementRubricId.trim()
    if (replacement === rubric.rubricId) {
      throw new Error('Replacement must be a different rubric.')
    }
    await deprecateRubric(rubric.rubricId, replacement)
    return { state: 'Deprecated', replacementRubricId: replacement }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      onDone(await run())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      title={TITLES[action]}
      onClose={() => {
        if (!busy) onCancel()
      }}
    >
      <form onSubmit={submit}>
        <Stack gap="sm">
          {action === 'publish' && (
            <Text>
              Publish &ldquo;{rubric.name}&rdquo;? Published rubrics cannot be
              edited or deleted.
            </Text>
          )}
          {action === 'delete' && (
            <Text>
              Delete &ldquo;{rubric.name}&rdquo; ({rubric.rubricId}) and all its
              questions? This cannot be undone.
            </Text>
          )}
          {action === 'deprecate' && (
            <>
              <Text>
                Deprecate &ldquo;{rubric.name}&rdquo;? Users will be told to use
                the replacement. This cannot be undone.
              </Text>
              <TextInput
                label="Replacement rubric ID"
                value={replacementRubricId}
                onChange={(event) =>
                  setReplacementRubricId(event.currentTarget.value)
                }
                placeholder="Enter replacement rubric ID"
                required
                data-autofocus
              />
            </>
          )}
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              color={action === 'delete' ? 'red' : undefined}
              loading={busy}
            >
              {SUBMIT_LABELS[action]}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}

export default RubricActionDialog
