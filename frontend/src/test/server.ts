import { setupServer } from 'msw/node'

/** Stands in for the backend. Each test adds the responses it needs. */
export const server = setupServer()
