import { Alert, Button, Group, Text } from '@mantine/core'
import { useEffect, useState, type ReactNode } from 'react'
import Modal from './Modal'

interface ConfirmModalProps {
  open: boolean
  title: string
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  /** Shown under the message, e.g. a 409 from the API. The caller keeps the modal open. */
  //error?: string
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
  //error,
  onClose,
  onConfirm,
  children,
}: ConfirmModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if(!open) {
      setError(null)
      setIsSubmitting(false)
    }
  }, [open])

  const handleConfirm = async () => {
    if(!onConfirm) return
    setError(null)
    setIsSubmitting(true)
    try{
      await onConfirm()
    } catch (err: any) {
      const data = err?.response?.data
      const message =
        data?.message ||
        data?.error?.message ||
        (typeof data?.error === 'string' ? data.error : null) ||
        err?.message ||
          'Something went wrong'
      setError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const isLoading = busy || isSubmitting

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
          loading={isLoading}
          onClick={handleConfirm}
        >
          {confirmLabel}
        </Button>
      </Group>
    </Modal>
  )
}
