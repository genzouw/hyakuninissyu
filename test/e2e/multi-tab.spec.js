import { test, expect } from '@playwright/test'
import poems from '../../src/data/poems'
import { stubExternalScripts } from './stub-external-scripts'

const collectedIds = (page) =>
  page.evaluate(() => JSON.parse(window.localStorage.getItem('collectedPoemIds') || '[]'))

// 表示中の問題に正解し、その歌の番号を返す
async function answerCorrectly (page) {
  const question = await page.locator('.main-container > p').textContent()
  const poem = poems.find((p) => p.question === question.trim())
  await page.locator('label.option', { hasText: poem.answer }).click()
  await expect(page.getByRole('button', { name: '次へ' })).toBeEnabled()
  return poem.id
}

test('2 つのタブで覚えた歌が、どちらも図鑑に残る', async ({ context }) => {
  const tabA = await context.newPage()
  const tabB = await context.newPage()
  for (const tab of [tabA, tabB]) {
    await stubExternalScripts(tab)
    // 出題順を固定し、2 つのタブで違う歌が出るようにする
    await tab.addInitScript((value) => { Math.random = () => value }, tab === tabA ? 0 : 0.99)
    // アプリの storage イベントの処理が終わったことを待つための印
    await tab.addInitScript(() => {
      window.addEventListener('storage', () => { window.storageEventReceived = true })
    })
    await tab.goto('/playing/1', { waitUntil: 'domcontentloaded' })
    await expect(tab.locator('label.option')).toHaveCount(4)
  }

  const idA = await answerCorrectly(tabA)
  await tabB.waitForFunction(() => window.storageEventReceived)
  expect(await collectedIds(tabB)).toEqual([idA])
  const idB = await answerCorrectly(tabB)
  expect(idB).not.toBe(idA)

  expect(await collectedIds(tabB)).toEqual([idA, idB])
})
