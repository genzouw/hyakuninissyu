import { test, expect } from '@playwright/test'
import poems from '../../src/data/poems'
import { stubExternalScripts } from './stub-external-scripts'

// 保存容量の不足などで、読み込みはできるが書き込みだけが失敗するブラウザを再現する
test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
  await page.addInitScript((ids) => {
    window.HTMLMediaElement.prototype.play = () => Promise.resolve()
    window.localStorage.setItem('collectedPoemIds', JSON.stringify(ids))
    window.Storage.prototype.setItem = () => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    }
  }, poems.slice(0, 10).map((poem) => poem.id))
})

test('記録を保存できなくても、デイリーチャレンジの結果画面へ進み、当日はクリア済みになる', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 15, 12))
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('link', { name: 'デイリーチャレンジ' }).click()

  for (let number = 1; number <= 5; number++) {
    await expect(page.getByText(`${number} / 5`, { exact: true })).toBeVisible()
    const question = await page.locator('.main-container > p').textContent()
    const poem = poems.find((p) => p.question === question.trim())
    await page.locator('label.option').filter({ hasText: poem.answer }).click()
    await page.getByRole('button', { name: '次へ' }).click()
  }

  await expect(page).toHaveURL(/\/daily-challenge-result\/5\/1\/0\/\d$/)

  // 再読み込みせずに戻る。保存できなかった値は、ページを開いている間だけ残る
  await page.getByRole('link', { name: 'トップへ戻る' }).click()
  await page.getByRole('link', { name: 'デイリーチャレンジ' }).click()
  await expect(page.getByText('今日のチャレンジクリア！')).toBeVisible()
})

test('記録を保存できなくても、条件を満たすバッジをすべて解除する', async ({ page }) => {
  await page.goto('/badges', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.badge-card.unlocked')).toHaveCount(2)
})
