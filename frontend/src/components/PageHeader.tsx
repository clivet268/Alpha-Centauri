import { Box, Button, Group, Text, Title } from '@mantine/core'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'

export interface BackLink {
  label: string
  to: string
}

interface PageHeaderProps {
  /** Where the back button goes, e.g. { label: 'Back to Rubrics', to: '/designer/rubric' }. */
  back?: BackLink
  title: ReactNode
  badge?: ReactNode
  meta?: ReactNode
  /** Session-level controls (refresh, log out) shown top right. */
  right?: ReactNode
}

// One header for every page: back button, title with status badge, and session controls.
export default function PageHeader({
  back,
  title,
  badge,
  meta,
  right,
}: PageHeaderProps) {
  const navigate = useNavigate()
  return (
    <Group component="header" justify="space-between" gap="lg" mb="md">
      {back && (
        <Button variant="default" onClick={() => navigate(back.to)}>
          {back.label}
        </Button>
      )}
      <Box flex={1} miw={0}>
        <Group gap="sm" wrap="nowrap">
          <Title order={2}>{title}</Title>
          {badge}
        </Group>
        {meta && (
          <Text size="sm" c="dimmed" mt={4}>
            {meta}
          </Text>
        )}
      </Box>
      {right && <Group gap="xs">{right}</Group>}
    </Group>
  )
}
