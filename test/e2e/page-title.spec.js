import fs from 'node:fs'
import { test, expect } from '@playwright/test'
import { extractStaticPaths } from '../../build/sitemap.mjs'
import { stubExternalScripts } from './stub-external-scripts'

const ROUTES = extractStaticPaths(fs.readFileSync('src/router/index.js', 'utf8'))

test.beforeEach(async ({ page }) => {
  await stubExternalScripts(page)
})

test('公開ルートのタイトルが重複しない', async ({ page }) => {
  const titles = []
  for (const path of ROUTES) {
    await page.goto(path)
    // Unhead がタイトルを反映するまで待つ。トップだけはサイト名のみになる
    await expect(page).toHaveTitle(path === '/' ? 'ひゃくにんいっしゅをおぼえよう' : /.+ \| ひゃくにんいっしゅをおぼえよう$/)
    titles.push(await page.title())
  }
  expect(titles).toEqual([...new Set(titles)])
})

test('画面を移るとタイトルが変わり、戻ると元に戻る', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'コレクション図鑑' }).click()
  await expect(page).toHaveTitle('コレクション図鑑 | ひゃくにんいっしゅをおぼえよう')
  await page.goBack()
  await expect(page).toHaveTitle('ひゃくにんいっしゅをおぼえよう')
})
