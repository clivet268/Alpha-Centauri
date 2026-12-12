import { Alert, Button, Group, TextInput } from '@mantine/core'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import LogoutButton from '../../components/LogoutButton'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import RubricTable from '../../components/RubricTable'
import Toolbar from '../../components/Toolbar'
import { createRubric } from '../../services/rubrics'

export default function NewRubricPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      const { rubricId } = await createRubric(name.trim())
      navigate(`/designer/rubric/${rubricId}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create rubric.')
      setBusy(false)
    }
  }

  return (
    <Page width="wide">
      <PageHeader
        back={{ label: 'Back to Rubrics', to: '/designer/rubric' }}
        title="New rubric"
        right={<LogoutButton role="designer" />}
      />

      <Toolbar onSubmit={submit}>
        <TextInput
          flex={1}
          aria-label="Rubric name"
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          placeholder="Rubric name, e.g. Preclinical Animal Studies"
          maxLength={200}
          required
          autoFocus
        />
        <Group gap="xs">
          <Button
            variant="default"
            onClick={() => navigate('/designer/rubric')}
          >
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!name.trim()}>
            Create Rubric
          </Button>
        </Group>
      </Toolbar>

      {error && (
        <Alert color="red" role="alert" mb="sm">
          {error}
        </Alert>
      )}

      <Alert color="yellow" mb="sm">
        Preview. Add questions to each section after the rubric is created.
      </Alert>
      <RubricTable mode="view" questions={[]} viewUrl="" />
    </Page>
  )
}
