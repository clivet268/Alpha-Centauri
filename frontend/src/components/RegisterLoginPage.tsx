import { Paper, Tabs } from '@mantine/core'
import { useState } from 'react'
import { ApiError } from '../services/api'
import { AuthCard } from './AuthForms'
import {
  EMAIL_FIELD,
  JOURNAL_NAME_FIELD,
  PASSWORD_FIELD,
  RUBRIC_ID_FIELD,
} from './authFields'
import type { AuthField } from './authFields'
import Page from './Page'
import PageHeader from './PageHeader'

interface RegisterLoginPageProps {
  roleLabel: string
  registerFields?: AuthField[]
  onRegister?: (values: Record<string, string>) => Promise<void>
  onLogin?: (values: Record<string, string>) => Promise<void>
}

const JOURNAL_REGISTER_FIELDS = [
  JOURNAL_NAME_FIELD,
  RUBRIC_ID_FIELD,
  EMAIL_FIELD,
  PASSWORD_FIELD,
]

export default function RegisterLoginPage({
  roleLabel,
  registerFields = JOURNAL_REGISTER_FIELDS,
  onRegister,
  onLogin,
}: RegisterLoginPageProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState<string>()

  async function handleRegister(values: Record<string, string>) {
    if (!onRegister) return
    setBusy(true)
    setError(undefined)
    try {
      await onRegister(values)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not register.')
    } finally {
      setBusy(false)
    }
  }

  async function handleLogin(values: Record<string, string>) {
    if (!onLogin) return
    setLoginBusy(true)
    setLoginError(undefined)
    try {
      await onLogin(values)
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : 'Could not log in.')
    } finally {
      setLoginBusy(false)
    }
  }

  return (
    <Page width="narrow">
      <PageHeader
        back={{ label: 'Back to Home', to: '/' }}
        title={`Sign in as ${roleLabel}`}
      />
      <Paper withBorder p="lg">
        <Tabs defaultValue="login" keepMounted={false}>
          <Tabs.List grow mb="md">
            <Tabs.Tab value="login">Sign in</Tabs.Tab>
            <Tabs.Tab value="register">Create account</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="login">
            <AuthCard
              fields={[EMAIL_FIELD, PASSWORD_FIELD]}
              submitLabel="Sign in"
              onSubmit={onLogin ? handleLogin : undefined}
              error={loginError}
              busy={loginBusy}
            />
          </Tabs.Panel>
          <Tabs.Panel value="register">
            <AuthCard
              fields={registerFields}
              submitLabel="Create account"
              onSubmit={onRegister ? handleRegister : undefined}
              error={error}
              busy={busy}
            />
          </Tabs.Panel>
        </Tabs>
      </Paper>
    </Page>
  )
}
