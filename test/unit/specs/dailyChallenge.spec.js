import {
  getTodayDateString,
  generateSeedFromDate,
  createSeededRandom,
  getTodaysChallengePoems,
  getCurrentStreak
} from '@/utils/dailyChallenge'

describe('dailyChallenge utilities', () => {
  it.each([
    ['broken', 0],
    ['-1', 0],
    ['0', 0],
    ['12', 12]
  ])('should read stored streak %s as %i', (stored, expected) => {
    const today = getTodayDateString()
    window.localStorage.setItem('dailyChallengeLastCompleted', today)
    window.localStorage.setItem('dailyChallengeStreak', stored)

    expect(getCurrentStreak(today)).toBe(expected)

    window.localStorage.removeItem('dailyChallengeLastCompleted')
    window.localStorage.removeItem('dailyChallengeStreak')
  })

  it('should generate today date string in YYYY-MM-DD format', () => {
    const dateString = getTodayDateString()
    expect(dateString).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('should generate same seed from same date string', () => {
    const seed1 = generateSeedFromDate('2025-01-01')
    const seed2 = generateSeedFromDate('2025-01-01')
    expect(seed1).toBe(seed2)
  })

  it('should generate different seeds from different date strings', () => {
    const seed1 = generateSeedFromDate('2025-01-01')
    const seed2 = generateSeedFromDate('2025-01-02')
    expect(seed1).not.toBe(seed2)
  })

  it('should create seeded random generator', () => {
    const random = createSeededRandom(12345)
    const num1 = random()
    const num2 = random()

    expect(num1).toBeGreaterThanOrEqual(0)
    expect(num1).toBeLessThan(1)
    expect(num2).toBeGreaterThanOrEqual(0)
    expect(num2).toBeLessThan(1)
    expect(num1).not.toBe(num2)
  })

  it('should select exactly 5 poems for daily challenge', () => {
    const poems = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      question: `Question ${i + 1}`,
      answer: `Answer ${i + 1}`,
      author: `Author ${i + 1}`
    }))

    const selectedPoems = getTodaysChallengePoems(poems, '2026-01-01')
    expect(selectedPoems).toHaveLength(5)
  })

  it('should select same poems on same day', () => {
    const poems = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      question: `Question ${i + 1}`,
      answer: `Answer ${i + 1}`,
      author: `Author ${i + 1}`
    }))

    const selected1 = getTodaysChallengePoems(poems, '2026-01-01')
    const selected2 = getTodaysChallengePoems(poems, '2026-01-01')

    expect(selected1.map(p => p.id)).toEqual(selected2.map(p => p.id))

    // 引数の出題日ではなく今日の日付で選ぶ実装を検知する
    const nextDay = getTodaysChallengePoems(poems, '2026-01-02')
    expect(nextDay.map(p => p.id)).not.toEqual(selected1.map(p => p.id))
  })

  // Note: localStorage tests are skipped in unit tests as localStorage is a browser API
  // These functions are tested through component integration tests instead
})
