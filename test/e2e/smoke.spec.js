import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { extractStaticPaths } from '../../build/sitemap.mjs'
import AxeBuilder from '@axe-core/playwright'
import { stubExternalScripts } from './stub-external-scripts'

// パラメータ不要の公開ルートは sitemap.xml と同じ抽出ロジックで src/router/index.js から取得し、
// ルートを追加してもスモークの対象から漏れないようにする
const ROUTES = extractStaticPaths(fs.readFileSync('src/router/index.js', 'utf8'))

// 抽出に失敗して 0 件のまま緑になるのを防ぐ
test('検査対象のルートを 1 件以上抽出できている', () => {
  expect(ROUTES.length).toBeGreaterThan(0)
})

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
})

for (const path of ROUTES) {
  test(`ランタイムエラーなく表示できる: ${path}`, async ({ page }) => {
    const pageErrors = []
    const consoleErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })

    const response = await page.goto(path, { waitUntil: 'domcontentloaded' })
    expect(response, `no response for ${path}`).not.toBeNull()
    expect(response.status(), `HTTP status for ${path}`).toBeLessThan(400)
    await expect(page.locator('#app')).toBeVisible()

    // タイマー表示が初期値から進むまで待ち、UPDATE_TIME の遅延コールバックで出るエラーを取りこぼさない
    if (path === '/time-attack') {
      await expect(page.locator('p.display-4').first()).not.toHaveText('00:00.00')
    }

    // eslint の vuejs-accessibility と同様、コントラストや aria 属性の妥当性などを axe-core で検査する
    // region 等のベストプラクティス違反は既存コードに多いため無視する
    // Bootstrap のカラーテーマ起因のコントラスト違反も除外する
    const accessibilityScanResults = await new AxeBuilder({ page })
      .disableRules(['landmark-one-main', 'page-has-heading-one', 'region', 'color-contrast'])
      .analyze()
    expect(accessibilityScanResults.violations, `accessibility violations on ${path}`).toEqual([])

    expect(pageErrors, `unhandled page errors on ${path}`).toEqual([])
    expect(consoleErrors, `console errors on ${path}`).toEqual([])
  })
}
