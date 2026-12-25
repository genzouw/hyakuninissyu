import router from '@/router'

describe('ルートのタイトル', () => {
  // トップはサイト名だけを表示するため、meta.title を持たない
  const routes = router.getRoutes().filter(({ name }) => name !== 'top')

  it.each(routes.map(({ name, meta }) => [name, meta.title]))('%s に meta.title がある', (name, title) => {
    expect(title).toEqual(expect.stringMatching(/\S/))
  })

  it('meta.title が重複しない', () => {
    const titles = routes.map(({ meta }) => meta.title)
    expect(new Set(titles).size).toBe(titles.length)
  })
})
