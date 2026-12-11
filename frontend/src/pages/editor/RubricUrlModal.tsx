import { Alert, Button, Code, Group, Text } from '@mantine/core'
import { useState } from 'react'
import Modal from '../../components/Modal'
import { ApiError } from '../../services/api'
import type { DashboardAssignment } from '../../services/journals'
import {
  generateReviewUrl,
  type GenerateReviewUrlResponse,
} from '../../services/reviewer'

interface RubricUrlModalProps {
  open: boolean
  assignment: DashboardAssignment | undefined
  onClose: () => void
  onIssued: () => void
}

const absolute = (url: string) =>
  url.startsWith('/') ? `${window.location.origin}${url}` : url

export default function RubricUrlModal({
  open,
  assignment,
  onClose,
  onIssued,
}: RubricUrlModalProps) {
  const [issued, setIssued] = useState<GenerateReviewUrlResponse>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const close = () => {
    setIssued(undefined)
    setError(undefined)
    setCopied(false)
    onClose()
  }

  const generate = async () => {
    if (!assignment) return
    setBusy(true)
    setError(undefined)
    try {
      const res = await generateReviewUrl(assignment.assignmentId)
      setIssued({ url: absolute(res.url), pin: res.pin })
      onIssued()
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not generate the URL.',
      )
    } finally {
      setBusy(false)
    }
  }

  const copy = async () => {
    if (!issued) return
    await navigator.clipboard.writeText(
      `RubricURL: ${issued.url}\nPIN: ${issued.pin}`,
    )
    setCopied(true)
  }

  const reissue = assignment && assignment.status !== 'Assigned'

  return (
    <Modal
      open={open}
      title={`RubricURL for ${assignment?.reviewerEmail ?? 'reviewer'}`}
      onClose={close}
    >
      {error && (
        <Alert color="red" role="alert" mb="sm">
          {error}
        </Alert>
      )}

      {issued ? (
        <>
          <Text mb="sm">
            Send both to the reviewer. The PIN is shown only once.
          </Text>
          <Text size="sm" fw={600}>
            RubricURL:
          </Text>
          <Code block mb="sm">
            {issued.url}
          </Code>
          <Text size="sm" fw={600}>
            PIN:
          </Text>
          <Code block>{issued.pin}</Code>
          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={close}>
              Close
            </Button>
            <Button onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button>
          </Group>
        </>
      ) : (
        <>
          <Text>
            {reissue
              ? 'A URL was already issued. Generating a new URL and PIN stops the old ones from working. Saved answers are kept.'
              : 'Generate a URL and PIN for this reviewer?'}
          </Text>
          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={close}>
              Cancel
            </Button>
            <Button loading={busy} onClick={generate}>
              {reissue ? 'Generate New' : 'Generate'}
            </Button>
          </Group>
        </>
      )}
    </Modal>
  )
}
