import { test, expect } from '@playwright/test'
import { stubExternalScripts } from './stub-external-scripts'

// トップ画面とデイリーチャレンジが縦にスクロールする大きさにする
test.use({ viewport: { width: 390, height: 664 } })

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
  // 効果音の再生中に画面を移ると play() が AbortError で拒否されることがあるため、再生は成功したことにする
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = () => Promise.resolve()
  })
})

const scrollY = (page) => page.evaluate(() => window.scrollY)

const scrollToBottom = (page) =>
  page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))

test('下までスクロールしてリンクを押すと、次の画面は先頭から表示し、戻ると元の位置に戻る', async ({ page }) => {
  await page.goto('/', { waitUntil: 'load' })
  const link = page.getByRole('link', { name: 'バッジコレクション' })
  await scrollToBottom(page)
  const before = await scrollY(page)
  expect(before).toBeGreaterThan(0)

  await link.click()
  await expect(page).toHaveURL(/\/badges$/)
  await expect.poll(() => scrollY(page)).toBe(0)

  await page.goBack()
  // WebKit では復元した位置が数 px ずれることがあるため、差で判定する
  await expect.poll(async () => Math.abs(await scrollY(page) - before)).toBeLessThan(10)
})

test('デイリーチャレンジの最後の「次へ」を押すと、結果画面は先頭から表示する', async ({ page }) => {
  await page.goto('/daily-challenge', { waitUntil: 'load' })
  for (let number = 1; number <= 5; number++) {
    await expect(page.getByText(`${number} / 5`, { exact: true })).toBeVisible()
    await page.locator('label.option').first().click()
    await scrollToBottom(page)
    expect(await scrollY(page)).toBeGreaterThan(0)
    await page.getByRole('button', { name: '次へ' }).click()
  }

  await expect(page).toHaveURL(/\/daily-challenge-result\//)
  await expect.poll(() => scrollY(page)).toBe(0)
})
