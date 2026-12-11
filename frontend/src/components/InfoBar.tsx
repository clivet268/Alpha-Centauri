import { Box, Paper, SimpleGrid, Text } from '@mantine/core'
import type { ReactNode } from 'react'

interface InfoItem {
  label: string
  value: ReactNode
  mono?: boolean
}

export default function InfoBar({ items }: { items: InfoItem[] }) {
  return (
    <Paper withBorder mb="sm">
      <SimpleGrid cols={{ base: 2, sm: items.length }} spacing={0}>
        {items.map((item) => (
          <Box key={item.label} px="md" py="xs" miw={0}>
            <Text size="xs" fw={600} c="dimmed">
              {item.label}
            </Text>
            <Text truncate ff={item.mono ? 'monospace' : undefined}>
              {item.value}
            </Text>
          </Box>
        ))}
      </SimpleGrid>
    </Paper>
  )
}
