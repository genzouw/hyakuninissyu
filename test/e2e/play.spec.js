import { test, expect } from '@playwright/test'
import poems from '../../src/data/poems'
import { stubExternalScripts } from './stub-external-scripts'

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
  // 効果音の再生中に画面を移ると play() が AbortError で拒否されることがある。
  // 検査したいのはゲームの進行なので、再生は成功したことにする
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = () => Promise.resolve()
  })
})

// Vue は捕捉した例外を app.config.errorHandler から console.error に出すだけで再送出しないため、
// pageerror に加えて console の error も集める
function collectErrors (page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return errors
}

// 表示中の上の句から正解を引き、正解または不正解の選択肢を選んで次へ進む
async function answerQuestion (page, { correct }) {
  const question = await page.locator('.main-container > p').textContent()
  const poem = poems.find((p) => p.question === question.trim())
  expect(poem, `問題文に一致する歌がある: ${question}`).toBeDefined()

  const choices = page.locator('label.option')
  await expect(choices).toHaveCount(4)
  const choice = correct
    ? choices.filter({ hasText: poem.answer })
    : choices.filter({ hasNotText: poem.answer }).first()
  await choice.click()
  await expect(choice).toHaveClass(/choiced/)

  await page.getByRole('button', { name: '次へ' }).click()
}

test('通常モード: 問題数の入力から結果画面まで遊べ、正解した歌が再読み込み後も図鑑に残る', async ({ page }) => {
  const errors = collectErrors(page)

  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('もんだいのかず').fill('3')
  await page.getByRole('button', { name: 'はじめる' }).click()
  await expect(page).toHaveURL(/\/playing\/3$/)

  const answers = [true, true, false]
  for (const [index, correct] of answers.entries()) {
    await expect(page.getByText(`[だい${index + 1}もん]`)).toBeVisible()
    await answerQuestion(page, { correct })
  }

  await expect(page).toHaveURL(/\/gameSet\/3\/2$/)
  await expect(page.getByText('3もん のうち')).toBeVisible()
  await expect(page.getByText('2もん せいかい')).toBeVisible()

  await page.goto('/collection', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('2 / 100')).toBeVisible()
  expect(errors).toEqual([])
})

test('デイリーチャレンジ: 全問正解すると結果が表示され、再訪時はクリア済みになる', async ({ page }) => {
  const errors = collectErrors(page)
  // 出題は日付で決まる。実行中に日付が変わって結果が揺れないよう固定する
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00+09:00'))

  await page.goto('/daily-challenge', { waitUntil: 'domcontentloaded' })
  for (let number = 1; number <= 5; number++) {
    await expect(page.getByText(`${number} / 5`, { exact: true })).toBeVisible()
    await answerQuestion(page, { correct: true })
  }

  await expect(page).toHaveURL(/\/daily-challenge-result\/5\/1\/0\/5$/)
  await expect(page.getByRole('heading', { name: 'パーフェクト！', exact: true })).toBeVisible()

  await page.goto('/daily-challenge', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('今日のチャレンジクリア！')).toBeVisible()
  expect(errors).toEqual([])
})

test('デイリーチャレンジ: 解答中に日付が変わっても、出題日の分として記録し、翌日の分を遊べる', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 0, 31, 23, 58))
  await page.addInitScript(() => {
    if (window.localStorage.getItem('dailyChallengeLastCompleted')) return
    window.localStorage.setItem('dailyChallengeLastCompleted', '2026-01-30')
    window.localStorage.setItem('dailyChallengeStreak', '3')
  })

  await page.goto('/daily-challenge', { waitUntil: 'domcontentloaded' })
  for (let number = 1; number <= 5; number++) {
    await expect(page.getByText(`${number} / 5`, { exact: true })).toBeVisible()
    if (number === 5) await page.clock.setFixedTime(new Date(2026, 1, 1, 0, 1))
    await answerQuestion(page, { correct: true })
  }

  // 1 月 30 日までの 3 日連続に、1 月 31 日の分が加わる
  await expect(page).toHaveURL(/\/daily-challenge-result\/5\/4\/3\/5$/)

  // 2 月 1 日の分はまだ遊んでいない
  await page.goto('/daily-challenge', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('1 / 5', { exact: true })).toBeVisible()
  await expect(page.getByText('4日連続')).toBeVisible()
})

test('デイリーチャレンジ: クリア済みの画面を開いたまま日付が変わると、翌日の分を始められる', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 0, 31, 23, 59) })
  await page.addInitScript(() => {
    window.localStorage.setItem('dailyChallengeLastCompleted', '2026-01-31')
    window.localStorage.setItem('dailyChallengeStreak', '3')
  })

  await page.goto('/daily-challenge', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('今日のチャレンジクリア！')).toBeVisible()

  await page.clock.fastForward('02:00')
  await page.getByRole('button', { name: '今日のチャレンジをはじめる' }).click()
  for (let number = 1; number <= 5; number++) {
    await expect(page.getByText(`${number} / 5`, { exact: true })).toBeVisible()
    await answerQuestion(page, { correct: true })
  }

  // 2 月 1 日の分として記録され、1 月 31 日までの 3 日連続に加わる
  await expect(page).toHaveURL(/\/daily-challenge-result\/5\/4\/3\/5$/)
})

test('AI対戦: 正解した直後のスコアに解き終えた問題数が表示され、全問を終えると結果画面へ進む', async ({ page }) => {
  const errors = collectErrors(page)
  // カウントダウンと AI の回答はタイマーで進む。AI が先に答えないよう時計を止め、テストから進める
  await page.clock.install({ time: new Date('2026-01-15T12:00:00+09:00') })
  await page.goto('/ai-battle', { waitUntil: 'domcontentloaded' })
  await page.clock.pauseAt(new Date('2026-01-15T13:00:00+09:00'))
  await page.getByRole('button', { name: '対戦開始！' }).click()

  for (let number = 1; number <= 10; number++) {
    await expect(page.getByText(`問題 ${number} / 10`)).toBeVisible()
    await page.clock.runFor(3000)
    const question = await page.locator('.question-text').textContent()
    const poem = poems.find((p) => p.question === question.trim())
    expect(poem, `問題文に一致する歌がある: ${question}`).toBeDefined()

    await page.locator('.choice-btn').filter({ hasText: poem.answer }).click()
    await expect(page.getByText('あなたが先に正解！')).toBeVisible()
    await expect(page.getByText(`${number} / ${number}`, { exact: true })).toBeVisible()
    await expect(page.getByText(`0 / ${number}`, { exact: true })).toBeVisible()
    await page.clock.runFor(2000)
  }

  await expect(page).toHaveURL(/\/ai-battle-result\/10\/0\/10\/normal$/)
  await expect(page.getByRole('heading', { name: 'あなたの勝ち！' })).toBeVisible()
  expect(errors).toEqual([])
})
