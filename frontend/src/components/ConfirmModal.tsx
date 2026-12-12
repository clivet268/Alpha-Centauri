import { Alert, Button, Group, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import Modal from './Modal'

interface ConfirmModalProps {
  open: boolean
  title: string
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  /** Shown under the message, e.g. a 409 from the API. The caller keeps the modal open. */
  error?: string
  onClose: () => void
  onConfirm?: () => void | Promise<void>
  children: ReactNode
}

export default function ConfirmModal({
  open,
  title,
  confirmLabel,
  danger,
  busy,
  error,
  onClose,
  onConfirm,
  children,
}: ConfirmModalProps) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <Text>{children}</Text>
      {error && (
        <Alert color="red" role="alert" mt="sm">
          {error}
        </Alert>
      )}
      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose}>
          Cancel
        </Button>
        <Button
          color={danger ? 'red' : undefined}
          loading={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </Group>
    </Modal>
  )
}
