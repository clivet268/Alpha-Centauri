import { Badge as MantineBadge } from '@mantine/core'

const COLORS: Record<string, string> = {
  Published: 'green',
  Completed: 'green',
  High: 'green',
  Unpublished: 'yellow',
  InProgress: 'blue',
  UrlIssued: 'blue',
  Moderate: 'yellow',
  Assigned: 'gray',
  Deprecated: 'red',
  Low: 'red',
}

const LABELS: Record<string, string> = {
  InProgress: 'In progress',
  UrlIssued: 'URL issued',
}

// Status pill for rubric states, assignment statuses and review quality.
export default function Badge({ value }: { value: string }) {
  return (
    <MantineBadge variant="light" color={COLORS[value] ?? 'gray'}>
      {LABELS[value] ?? value}
    </MantineBadge>
  )
}
