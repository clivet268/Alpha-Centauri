import {
  Anchor,
  Box,
  Button,
  Card,
  Container,
  Group,
  SimpleGrid,
  Text,
  Title,
} from '@mantine/core'
import { Link } from 'react-router'

interface Role {
  title: string
  description: string
  primary: { label: string; to: string }
  links: { label: string; to: string }[]
}

const ROLES: Role[] = [
  {
    title: 'Rubric Designer',
    description: 'Create, publish and manage review rubrics.',
    primary: { label: 'Open rubrics', to: '/designer/rubric' },
    links: [{ label: 'Sign in', to: '/designer/login' }],
  },
  {
    title: 'Journal Editor',
    description: 'Manage issues, paper and reviewer assignments.',
    primary: { label: 'Open dashboard', to: '/editor/dashboard' },
    links: [{ label: 'Sign in', to: '/editor/login' }],
  },
  {
    title: 'Reviewer',
    description: 'Score a paper using your RubricURL and PIN.',
    primary: { label: 'Access review', to: '/review' },
    links: [],
  },
]

export default function HomePage() {
  return (
    <Container component="main" size="md" py="xl">
      <Box component="header" ta="center" mb={48}>
        <Title order={1}>RASER</Title>
        <Text size="lg" c="dimmed" mt="xs">
          Choose your role to get started.
        </Text>
      </Box>

      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="lg">
        {ROLES.map((role) => (
          <Card key={role.title} component="section" withBorder p="xl">
            <Title order={3}>{role.title}</Title>
            <Text c="dimmed" mt="xs" mb="lg" flex={1}>
              {role.description}
            </Text>
            <Button component={Link} to={role.primary.to} fullWidth size="md">
              {role.primary.label}
            </Button>
            {role.links.length > 0 && (
              <Group component="nav" justify="center" mt="sm" gap="md">
                {role.links.map((link) => (
                  <Anchor
                    key={link.to}
                    component={Link}
                    to={link.to}
                    size="sm"
                    c="dimmed"
                  >
                    {link.label}
                  </Anchor>
                ))}
              </Group>
            )}
          </Card>
        ))}
      </SimpleGrid>
    </Container>
  )
}
