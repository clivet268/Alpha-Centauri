import { Table } from '@mantine/core'
import type { ReactNode } from 'react'

export interface Column<T> {
  header: string
  render: (row: T) => ReactNode
}

interface ListTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  selectedRows?: number[]
  onRowClick?: (row: T, index: number) => void
  /** Shown as a single row when there are no rows. */
  empty?: string
}

export default function ListTable<T>({
  columns,
  rows,
  selectedRows = [],
  onRowClick,
  empty,
}: ListTableProps<T>) {
  return (
    <Table
      stickyHeader
      highlightOnHover={!!onRowClick}
      verticalSpacing="sm"
      horizontalSpacing="md"
    >
      <Table.Thead>
        <Table.Tr>
          {columns.map((c) => (
            <Table.Th key={c.header}>{c.header}</Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.length === 0 && empty && (
          <Table.Tr>
            <Table.Td colSpan={columns.length} ta="center" c="dimmed" py="lg">
              {empty}
            </Table.Td>
          </Table.Tr>
        )}
        {rows.map((row, i) => {
          const selected = selectedRows.includes(i)
          return (
            <Table.Tr
              key={i}
              bg={selected ? 'var(--mantine-primary-color-light)' : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
              onClick={onRowClick ? () => onRowClick(row, i) : undefined}
            >
              {columns.map((c) => (
                <Table.Td key={c.header}>{c.render(row)}</Table.Td>
              ))}
            </Table.Tr>
          )
        })}
      </Table.Tbody>
    </Table>
  )
}
