import { test, expect } from '@playwright/test'
import { stubExternalScripts } from './stub-external-scripts'

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
})

// widgets.js は、画面遷移で後から表示されたリンクをボタンに置き換えず、data-url も読まない。
// そのリンクから投稿画面へ渡るサイトの URL は href のパラメータだけなので、href 自体に url が要る
test('シェアのリンクにサイトの URL が入っている', async ({ page }) => {
  await page.goto('/gameSet/1/1', { waitUntil: 'domcontentloaded' })

  // 結果画面とフッターの 2 か所
  const links = page.getByRole('link', { name: 'シェア' })
  await expect(links).toHaveCount(2)

  const urls = await links.evaluateAll((elements) =>
    elements.map((element) => new URL(element.href).searchParams.get('url'))
  )
  expect(urls).toEqual([
    'https://hyakuninissyu.genzouw.com',
    'https://hyakuninissyu.genzouw.com',
  ])
})
