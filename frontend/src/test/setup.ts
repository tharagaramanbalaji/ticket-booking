import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { server } from './server'

// Rendering slows down under coverage and a busy machine; waiting longer changes no assertion.
configure({ asyncUtilTimeout: 4_000 })

// Requests that no test expects fail loudly instead of reaching a real network.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  sessionStorage.clear()
})
afterAll(() => server.close())
