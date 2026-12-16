import { test, expect } from '@playwright/test'
import { stubExternalScripts } from './stub-external-scripts'

// 効果音を読み込めないと play() は決着せず、画面を離れて <audio> が DOM から外れた時点で
// AbortError で拒否される。jsdom では再現できないため、実ブラウザで未処理の拒否が出ないことを確かめる
for (const path of ['/playing/2', '/time-attack', '/daily-challenge']) {
  test(`効果音を読み込めなくても ${path} の回答と画面移動で例外が出ない`, async ({ page }) => {
    await stubExternalScripts(page)
    await page.route('**/*.mp3', (route) => route.abort('internetdisconnected'))
    const pageErrors = []
    const warnings = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'warning') warnings.push(m.text())
    })

    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const choice = page.locator('label.option').first()
    await choice.click()
    await expect(choice).toHaveClass(/choiced|correct/)
    await page.locator('.navbar-brand').click()
    await expect(page).toHaveURL(/\/$/)

    // 警告が出ることで、再生が実際に拒否される経路を通ったことも確かめる
    await expect.poll(() => warnings.join('\n')).toContain('効果音を再生できませんでした')
    expect(pageErrors).toEqual([])
  })
}
