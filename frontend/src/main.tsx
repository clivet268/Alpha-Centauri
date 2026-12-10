import '@mantine/core/styles.css'
import { Box, MantineProvider, createTheme } from '@mantine/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'

const theme = createTheme({ cursorType: 'pointer' })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <Box bg="gray.0" mih="100vh">
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </Box>
    </MantineProvider>
  </StrictMode>,
)
