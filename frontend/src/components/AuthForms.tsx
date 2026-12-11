import { Alert, Button, PasswordInput, Stack, TextInput } from '@mantine/core'
import type { FormEvent } from 'react'
import type { AuthField } from './authFields'

interface AuthCardProps {
  fields: AuthField[]
  submitLabel: string
  onSubmit?: (values: Record<string, string>) => void
  error?: string
  busy?: boolean
}

export function AuthCard({
  fields,
  submitLabel,
  onSubmit,
  error,
  busy = false,
}: AuthCardProps) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values: Record<string, string> = {}
    for (const [name, value] of new FormData(e.currentTarget)) {
      values[name] = String(value)
    }
    onSubmit?.(values)
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="sm">
        {fields.map((f) =>
          f.type === 'password' ? (
            <PasswordInput
              key={f.name}
              name={f.name}
              label={f.label}
              required
            />
          ) : (
            <TextInput
              key={f.name}
              name={f.name}
              label={f.label}
              type={f.type ?? 'text'}
              inputMode={f.inputMode}
              placeholder={f.placeholder}
              required
            />
          ),
        )}
        {error && (
          <Alert color="red" role="alert">
            {error}
          </Alert>
        )}
        <Button type="submit" fullWidth size="md" loading={busy}>
          {submitLabel}
        </Button>
      </Stack>
    </form>
  )
}
