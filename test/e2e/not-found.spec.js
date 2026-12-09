import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { stubExternalScripts } from './stub-external-scripts'

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
})

// 打ち間違いの URL と、パラメータが欠けてどのルートにも一致しない URL（1 階層と 2 階層）
for (const path of ['/no-such-page', '/playing', '/gameSet/10']) {
  test(`未定義の URL で 404 画面を表示する: ${path}`, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })

    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'ページがみつかりませんでした' })).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')

    // 除外するルールは smoke.spec.js と揃える
    const accessibilityScanResults = await new AxeBuilder({ page })
      .disableRules(['landmark-one-main', 'page-has-heading-one', 'region', 'color-contrast'])
      .analyze()
    expect(accessibilityScanResults.violations, `accessibility violations on ${path}`).toEqual([])

    // トップへ戻ったら noindex が外れていること（正規のページを検索結果から外さない）
    await page.getByRole('link', { name: 'トップへもどる' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0)

    expect(errors, `page errors and console errors on ${path}`).toEqual([])
  })
}
