import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Load backend/.env (DATABASE_URL) into process.env for tests.
    env: loadEnv('', process.cwd(), ''),
    // All files share one database, and some (rubric-list) read global lists another
    // file could be writing to at the same time. Run files one at a time.
    fileParallelism: false,
  },
})
