import { Alert, Button, Group, Stack, TextInput } from '@mantine/core'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '../services/api'
import Modal from './Modal'

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'number' | 'email' | 'date'
  defaultValue?: string
}

interface FormModalProps {
  open: boolean
  title: string
  fields: FieldDef[]
  submitLabel?: string
  onClose: () => void
  // Receives the raw input values keyed by field name. Throw to keep the modal
  // open and show the error; the caller closes the modal on success.
  onSubmit?: (values: Record<string, string>) => Promise<void>
  children?: ReactNode
}

export default function FormModal({
  open,
  title,
  fields,
  submitLabel = 'Submit',
  onClose,
  onSubmit,
  children,
}: FormModalProps) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  const handleClose = () => {
    setError(undefined)
    onClose()
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!onSubmit) return
    const data = new FormData(e.currentTarget)
    const values = Object.fromEntries(
      fields.map((f) => [f.name, String(data.get(f.name) ?? '')]),
    )
    setSubmitting(true)
    setError(undefined)
    try {
      await onSubmit(values)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} title={title} onClose={handleClose}>
      {children}
      <form onSubmit={handleSubmit}>
        <Stack gap="sm">
          {fields.map((f) => (
            <TextInput
              key={f.name}
              name={f.name}
              label={f.label}
              type={f.type ?? 'text'}
              defaultValue={f.defaultValue}
              required
            />
          ))}
          {error && (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitLabel}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
