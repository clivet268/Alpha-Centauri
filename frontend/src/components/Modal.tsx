import { Modal as MantineModal } from '@mantine/core'
import type { ReactNode } from 'react'

interface ModalProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

export default function Modal({ open, title, onClose, children }: ModalProps) {
  return (
    <MantineModal opened={open} title={title} onClose={onClose} centered>
      {children}
    </MantineModal>
  )
}
