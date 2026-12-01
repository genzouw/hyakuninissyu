import { getStorage } from '../../../src/utils/storage'
import {
  getCurrentStreak,
  isTodaysChallengeCompleted,
  markTodaysChallengeCompleted,
  updateStreak,
} from '../../../src/utils/dailyChallenge'

describe('getStorage', () => {
  afterEach(() => {
    jest.restoreAllMocks()
    window.localStorage.clear()
  })

  it('localStorage が使えるときは localStorage を返す', () => {
    expect(getStorage()).toBe(window.localStorage)
  })

  it('localStorage の参照が例外になるときはメモリ上に保存する', () => {
    jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError')
    })

    const storage = getStorage()
    expect(storage.getItem('key')).toBeNull()
    storage.setItem('key', 1)
    expect(getStorage().getItem('key')).toBe('1')
    storage.removeItem('key')
    expect(storage.getItem('key')).toBeNull()
  })
})

describe('デイリーチャレンジの記録', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(new Date(2026, 0, 1, 12))
    window.localStorage.clear()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('完了を記録すると当日は完了済みになる', () => {
    expect(isTodaysChallengeCompleted()).toBe(false)
    markTodaysChallengeCompleted()
    expect(isTodaysChallengeCompleted()).toBe(true)
  })

  it('連続で成功すると日数が増え、失敗すると 0 に戻る', () => {
    expect(getCurrentStreak()).toBe(0)
    updateStreak(true)
    markTodaysChallengeCompleted()
    expect(getCurrentStreak()).toBe(1)

    jest.setSystemTime(new Date(2026, 0, 2, 12))
    updateStreak(true)
    expect(getCurrentStreak()).toBe(2)

    updateStreak(false)
    expect(getCurrentStreak()).toBe(0)
  })
})
