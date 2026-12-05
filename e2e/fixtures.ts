import { test as base, expect } from '@playwright/test'

type Fixtures = {
  /** Console messages matching one of these are allowed, for tests that cause errors on purpose. */
  allowConsole: RegExp[]
  /** Checks every page for console errors and warnings, page errors and requests that leave this computer. */
  guard: void
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

export const test = base.extend<Fixtures>({
  allowConsole: async ({}, use) => {
    await use([])
  },
  guard: [
    async ({ page, allowConsole }, use) => {
      const problems: string[] = []
      page.on('console', (message) => {
        const type = message.type()
        if (type !== 'error' && type !== 'warning') return
        const text = message.text()
        if (allowConsole.some((pattern) => pattern.test(text))) return
        problems.push(`console ${type}: ${text}`)
      })
      page.on('pageerror', (error) => {
        problems.push(`page error: ${error.message}`)
      })
      page.on('request', (request) => {
        const url = new URL(request.url())
        if (!url.protocol.startsWith('http')) return
        if (!LOCAL_HOSTS.has(url.hostname)) problems.push(`request left this computer: ${request.url()}`)
      })
      await use()
      expect(problems, 'console errors, page errors or outside requests').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
