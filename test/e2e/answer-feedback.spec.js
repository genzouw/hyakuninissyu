import { test, expect } from '@playwright/test'
import poems from '../../src/data/poems'
import { stubExternalScripts } from './stub-external-scripts'

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
  // 効果音の再生中に画面を移ると play() が拒否されることがあるため、再生は成功したことにする
  await page.addInitScript(() => {
    window.HTMLMediaElement.prototype.play = () => Promise.resolve()
  })
})

// 選択肢を 1 つ選び、選んだ選択肢の背景色と末尾の記号を返す
async function choose (page, { correct }) {
  const question = await page.locator('.main-container > p').textContent()
  const poem = poems.find((p) => p.question === question.trim())
  expect(poem, `問題文に一致する歌がある: ${question}`).toBeDefined()

  const choices = page.locator('label.option')
  const choice = correct
    ? choices.filter({ hasText: poem.answer })
    : choices.filter({ hasNotText: poem.answer }).first()
  await choice.click()
  await expect(choice).toHaveClass(/choiced/)
  return choice.evaluate(async (el) => {
    // 色の transition の途中の値を読まないよう、終わるまで待つ
    await Promise.all(el.getAnimations().map((animation) => animation.finished))
    return {
      background: getComputedStyle(el).backgroundColor,
      mark: getComputedStyle(el, '::after').content,
    }
  })
}

for (const path of ['/playing/2', '/time-attack', '/daily-challenge']) {
  test(`正解と不正解で、選んだ選択肢の色と記号が変わる: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const right = await choose(page, { correct: true })
    await page.getByRole('button', { name: '次へ' }).click()
    const wrong = await choose(page, { correct: false })

    expect.soft(right.background).not.toBe(wrong.background)
    expect.soft(right.mark).toContain('○')
    expect.soft(wrong.mark).toContain('×')
  })
}
