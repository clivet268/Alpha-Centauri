import { Paper, Text } from '@mantine/core'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AuthCard } from '../../components/AuthForms'
import type { AuthField } from '../../components/authFields'
import Page from '../../components/Page'
import PageHeader from '../../components/PageHeader'
import { ApiError } from '../../services/api.ts'
import { setStoredReviewCredentials } from '../../services/reviewSession.ts'
import { accessReview, parseReviewToken } from '../../services/reviews.ts'

// Served at /review (paste the RubricURL + PIN) and at /r/:reviewToken (the emailed link: only the PIN is needed).
export default function ReviewerAccessPage() {
  const navigate = useNavigate()
  const { reviewToken: tokenFromRoute } = useParams()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)

  const fields: AuthField[] = [
    ...(tokenFromRoute
      ? []
      : [
          {
            name: 'rubricUrl',
            label: 'RubricURL or token',
            placeholder: 'Paste the link from your email',
          },
        ]),
    {
      name: 'pin',
      label: 'PIN',
      placeholder: '6 digits',
      inputMode: 'numeric',
    },
  ]

  async function handleSubmit(values: Record<string, string>) {
    const reviewToken =
      tokenFromRoute ?? parseReviewToken(values.rubricUrl ?? '')
    if (!reviewToken) {
      setError('Enter the RubricURL from your email.')
      return
    }
    const creds = { reviewToken, pin: (values.pin ?? '').trim() }

    setBusy(true)
    setError(undefined)
    try {
      await accessReview(creds) // validates the token + PIN; the review page loads the data itself
      setStoredReviewCredentials(creds)
      navigate('/review/rubric')
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Something went wrong. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page width="narrow">
      <PageHeader
        back={{ label: 'Back to Home', to: '/' }}
        title="Open your review"
      />
      <Paper withBorder p="lg">
        <Text size="sm" c="dimmed" mb="sm">
          Use the RubricURL and PIN the journal editor sent you.
        </Text>
        <AuthCard
          fields={fields}
          submitLabel="Open review"
          onSubmit={handleSubmit}
          error={error}
          busy={busy}
        />
      </Paper>
    </Page>
  )
}
