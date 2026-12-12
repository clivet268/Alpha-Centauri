import { Group, Paper } from '@mantine/core'
import type { FormEventHandler, ReactNode } from 'react'

interface ToolbarProps {
  children: ReactNode
  onSubmit?: FormEventHandler<HTMLFormElement>
}

export default function Toolbar({ children, onSubmit }: ToolbarProps) {
  const bar = (
    <Paper withBorder px="md" py="sm" mb="sm">
      <Group justify="space-between">{children}</Group>
    </Paper>
  )
  return onSubmit ? <form onSubmit={onSubmit}>{bar}</form> : bar
}
