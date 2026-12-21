import { test, expect } from '@playwright/test'
import { stubExternalScripts } from './stub-external-scripts'

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
})

const NOT_FOUND = 'ページがみつかりませんでした'

// ルートの形には一致するが、パラメータの値が不正な URL
for (const path of [
  '/playing/abc',
  '/playing/0',
  '/playing/101',
  '/gameSet/a/b',
  '/time-attack-result/a/b',
  '/ai-battle-result/5/3/10/unknown',
  '/ai-battle-result/5/3/10/HARD',
  '/daily-challenge-result/6/1/0',
  // 以下は不正な値が 1 つだけ。そのパラメータの制約が外れたことを検知する
  '/gameSet/101/10',
  '/gameSet/10/101',
  '/time-attack-result/abc/100',
  '/time-attack-result/61000/101',
  '/ai-battle-result/a/3/10/easy',
  '/ai-battle-result/5/a/10/easy',
  '/ai-battle-result/5/3/0/easy',
  '/daily-challenge-result/5/a/0',
  '/daily-challenge-result/5/1/a',
  '/daily-challenge-result/5/1/0/6',
]) {
  test(`パラメータが不正な URL で 404 画面を表示する: ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: NOT_FOUND })).toBeVisible()
  })
}

// 正規表現を狭くしすぎて、正しい URL まで 404 にしていないこと
for (const path of [
  '/playing/1',
  '/playing/100',
  '/gameSet/100/100',
  '/time-attack-result/61000/100',
  '/ai-battle-result/0/30/30/hard',
  '/daily-challenge-result/5/1/0',
  '/daily-challenge-result/5/12/11/5',
]) {
  test(`範囲内のパラメータの URL は 404 画面にならない: ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.locator('#app .container-fluid').last()).not.toBeEmpty()
    await expect(page.getByRole('heading', { name: NOT_FOUND })).toHaveCount(0)
  })
}
