import { getStorage, readItem, saveItem } from '../../../src/utils/storage'
import {
  getCurrentStreak,
  isTodaysChallengeCompleted,
  getTodayDateString,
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
    markTodaysChallengeCompleted(getTodayDateString())
    expect(isTodaysChallengeCompleted()).toBe(true)
  })

  it('連続で成功すると日数が増え、失敗すると 0 に戻る', () => {
    expect(getCurrentStreak(getTodayDateString())).toBe(0)
    updateStreak(true, getTodayDateString())
    markTodaysChallengeCompleted(getTodayDateString())
    expect(getCurrentStreak(getTodayDateString())).toBe(1)

    jest.setSystemTime(new Date(2026, 0, 2, 12))
    updateStreak(true, getTodayDateString())
    expect(getCurrentStreak(getTodayDateString())).toBe(2)

    updateStreak(false, getTodayDateString())
    expect(getCurrentStreak(getTodayDateString())).toBe(0)
  })

  it.each([
    ['出題日の分', '2025-12-30'],
    ['出題日より後で今日より前の分', '2025-12-31'],
    ['今日の分', '2026-01-01'],
  ])('別のタブで%sを完了済みなら、12 月 30 日の出題の完了で記録を変えない', (_, lastCompleted) => {
    window.localStorage.setItem('dailyChallengeLastCompleted', lastCompleted)
    window.localStorage.setItem('dailyChallengeStreak', '5')

    updateStreak(true, '2025-12-30')
    markTodaysChallengeCompleted('2025-12-30')

    expect(getCurrentStreak('2025-12-30')).toBe(5)
    expect(window.localStorage.getItem('dailyChallengeLastCompleted')).toBe(lastCompleted)
  })

  it.each(['broken', '2026-01-02'])('保存された完了日が %s なら、今日の完了で上書きする', (stored) => {
    window.localStorage.setItem('dailyChallengeLastCompleted', stored)
    window.localStorage.setItem('dailyChallengeStreak', '5')

    updateStreak(true, '2026-01-01')
    markTodaysChallengeCompleted('2026-01-01')

    expect(getCurrentStreak('2026-01-01')).toBe(1)
    expect(isTodaysChallengeCompleted()).toBe(true)
  })

  it.each(['2025-12-32', '2025-12-30x'])('保存された完了日 %s は暦日でないので、12 月 30 日の出題の完了で上書きする', (stored) => {
    window.localStorage.setItem('dailyChallengeLastCompleted', stored)
    window.localStorage.setItem('dailyChallengeStreak', '5')

    updateStreak(true, '2025-12-30')
    markTodaysChallengeCompleted('2025-12-30')

    expect(getCurrentStreak('2025-12-30')).toBe(1)
    expect(window.localStorage.getItem('dailyChallengeLastCompleted')).toBe('2025-12-30')
  })
})

describe('書き込みに失敗する localStorage', () => {
  let setItem

  beforeEach(() => {
    window.localStorage.clear()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    setItem = jest.spyOn(window.Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
    delete window.Sentry
    // メモリに残した値を次のテストへ持ち越さない
    saveItem('key', '')
    window.localStorage.clear()
  })

  it('例外にせず、書き込めなかった値を読み出せる', () => {
    expect(() => saveItem('key', 'new')).not.toThrow()

    expect(readItem('key')).toBe('new')
    expect(window.localStorage.getItem('key')).toBeNull()
    expect(console.error).toHaveBeenCalledTimes(1)
  })

  it('失敗を Sentry へ送る', () => {
    window.Sentry = { captureException: jest.fn() }

    saveItem('key', 'new')

    expect(window.Sentry.captureException).toHaveBeenCalledWith(expect.objectContaining({ name: 'QuotaExceededError' }))
  })

  it('localStorage を参照できない環境でも、保存した値を読み出せる', () => {
    jest.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError')
    })

    saveItem('key', 'new')

    expect(readItem('key')).toBe('new')
  })

  it('書き込めるようになったら、localStorage の値を読む', () => {
    saveItem('key', 'old')
    setItem.mockRestore()

    saveItem('key', 'new')
    window.localStorage.setItem('key', 'other tab')

    expect(readItem('key')).toBe('other tab')
  })
})
