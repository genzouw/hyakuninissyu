import { describe, it, expect, beforeEach, jest } from '@jest/globals'

// 本番のストア（検証の配線を含む）を、保存値を用意してから読み込み直す
function loadStore (saved) {
  window.localStorage.setItem('collectedPoemIds', saved)
  let store
  jest.isolateModules(() => {
    store = require('@/store').default
  })
  return store
}

describe('保存された収集状況の読み込み', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it.each(['null', '{}', '"abc"', '1'])('%s は削除して 0 首にする', async (saved) => {
    jest.spyOn(console, 'error').mockImplementation(() => {})

    const store = loadStore(saved)

    expect(store.getters['collection/collectedCount']).toBe(0)
    expect(window.localStorage.getItem('collectedPoemIds')).toBeNull()
    await expect(store.dispatch('collection/addCollectedPoem', 5)).resolves.toBe(true)
    expect(window.localStorage.getItem('collectedPoemIds')).toBe('[5]')
  })

  it.each([
    ['[1,1,1,1,1,1,1,1,1,1]', [1]],
    ['[999,"1",1,0,101,1.5,null,100]', [1, 100]],
    ['[999]', []],
  ])('%s は実在する歌の ID だけにして保存し直す', (saved, expected) => {
    const store = loadStore(saved)

    expect(store.getters['collection/collectedCount']).toBe(expected.length)
    expect(store.state.collection.collectedPoemIds).toEqual(expected)
    expect(window.localStorage.getItem('collectedPoemIds')).toBe(JSON.stringify(expected))
  })
})
