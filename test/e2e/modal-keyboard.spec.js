import { test, expect } from '@playwright/test'
import { stubExternalScripts } from './stub-external-scripts'

// 閉じるボタンのクリックは Enter の keydown で起き、フォーカスがカードへ戻った後に keyup が届く。
// カードが Enter の keyup で開くと、閉じた直後に開き直す
for (const { path, card } of [
  { path: '/collection', card: '.poem-card' },
  { path: '/badges', card: '.badge-card' },
]) {
  test(`Enter で開いた詳細を Enter で閉じられる: ${path}`, async ({ page }) => {
    await stubExternalScripts(page)
    await page.goto(path)

    const firstCard = page.locator(card).first()
    const dialog = page.getByRole('dialog')
    await firstCard.press('Enter')
    // 開き終わる前に閉じると、フォーカスがカードへ戻らない
    await expect(page.locator('[role="dialog"]:focus-within')).toBeVisible()

    await dialog.locator('.btn-close').focus()
    await page.keyboard.down('Enter')
    // フォーカスが戻る前に keyup を送ると、不具合があっても開き直さない
    await expect(firstCard).toBeFocused()
    await page.keyboard.up('Enter')

    // 開き直す前に判定が通らないよう、開く処理が済む時間を置いてから確かめる
    // eslint-disable-next-line playwright/no-wait-for-timeout -- 開き直さないことは、待つ対象になる変化が無い
    await page.waitForTimeout(500)
    await expect(dialog).toBeHidden()
  })
}
