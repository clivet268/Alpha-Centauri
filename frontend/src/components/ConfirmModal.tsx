import { Button, Group, Text } from '@mantine/core'
import { type ReactNode, useEffect, useState } from 'react'
import Modal from './Modal'

interface ConfirmModalProps {
  open: boolean
  title: string
  confirmLabel: string
  danger?: boolean
  busy?: boolean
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
        <Text size="sm" mt="sm">
          {error}
        </Text>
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
