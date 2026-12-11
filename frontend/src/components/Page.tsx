import { Container, type ContainerProps } from '@mantine/core'
import type { ReactNode } from 'react'

const WIDTHS = { narrow: 560, normal: 1200, wide: 1440 }

interface PageProps extends Omit<ContainerProps, 'size'> {
  width?: keyof typeof WIDTHS
  children: ReactNode
}

export default function Page({
  width = 'normal',
  children,
  ...rest
}: PageProps) {
  return (
    <Container size={WIDTHS[width]} pt="lg" pb={48} {...rest}>
      {children}
    </Container>
  )
}
