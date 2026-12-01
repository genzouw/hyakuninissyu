import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { extractStaticPaths } from '../../build/sitemap.mjs'
import { stubExternalScripts } from './stub-external-scripts'

const ROUTES = extractStaticPaths(fs.readFileSync('src/router/index.js', 'utf8'))

// Cookie やサイトデータの保存を拒否した利用者のブラウザでは、
// window.localStorage を参照しただけで SecurityError が投げられる。
test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get () {
        throw new DOMException('Access is denied for this document.', 'SecurityError')
      },
    })
  })
})

for (const path of ROUTES) {
  test(`localStorage が使えなくても表示できる: ${path}`, async ({ page }) => {
    const pageErrors = []
    const consoleErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })

    await page.goto(path, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#app')).toBeVisible()
    await expect(page.locator('#app')).not.toBeEmpty()

    expect(pageErrors, `unhandled page errors on ${path}`).toEqual([])
    expect(consoleErrors, `console errors on ${path}`).toEqual([])
  })
}
