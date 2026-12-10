import { Box, Group, Paper, Progress, Stack, Text } from '@mantine/core'
import type { ReactNode } from 'react'
import Badge from './Badge'

interface ScoreSummaryProps {
  label: string
  max: number
  score?: number
  low: number | null
  high: number | null
  quality?: string
  lowInput?: ReactNode
  highInput?: ReactNode
}

const pct = (value: number, max: number) =>
  max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0

export default function ScoreSummary({
  label,
  max,
  score,
  low,
  high,
  quality,
  lowInput,
  highInput,
}: ScoreSummaryProps) {
  const hasBands = low !== null && high !== null && low <= high
  const lowEnd = hasBands ? pct(low, max) : 0
  const highStart = hasBands ? pct(high, max) : 0

  return (
    <Paper p="md" mt="xs">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-end">
          <Text size="sm" fw={700} c="dimmed" tt="uppercase">
            {label}
          </Text>
          <Group gap="xs" align="center">
            <Text size="xl" fw={700}>
              {score === undefined ? max : `${score} / ${max}`}
            </Text>
            {quality && <Badge value={quality} />}
          </Group>
        </Group>

        <Box pos="relative" py={6}>
          {hasBands ? (
            <Progress.Root size="lg">
              <Progress.Section value={lowEnd} color="red" />
              <Progress.Section value={highStart - lowEnd} color="yellow" />
              <Progress.Section value={100 - highStart} color="green" />
            </Progress.Root>
          ) : (
            <Progress size="lg" value={0} />
          )}
          {score !== undefined && (
            <Box
              pos="absolute"
              top={0}
              bottom={0}
              left={`${pct(score, max)}%`}
              w={4}
              bg="var(--mantine-color-text)"
              style={{ transform: 'translateX(-50%)', borderRadius: 2 }}
              aria-hidden
            />
          )}
        </Box>

        <Group justify="space-between" gap="xs">
          <Text component="div" size="sm" fw={700} c="red.8">
            Low &lt; {lowInput ?? low ?? 'Not set'}
          </Text>
          <Text size="sm" fw={700} c="yellow.8">
            Moderate in between
          </Text>
          <Text component="div" size="sm" fw={700} c="green.8">
            High &ge; {highInput ?? high ?? 'Not set'}
          </Text>
        </Group>
      </Stack>
    </Paper>
  )
}
