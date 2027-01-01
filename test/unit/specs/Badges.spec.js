import { describe, it, expect, beforeEach, jest } from '@jest/globals'

import { mount } from '@vue/test-utils'
import { createStore as createVuexStore } from 'vuex'
import { createBootstrap } from 'bootstrap-vue-next'
import Badges from '@/components/Badges'
import { badges } from '@/data/badges'
import { badgeJudges } from '@/utils/badgeJudges'
import poems from '@/data/poems'
import collectionModule from '@/store/modules/collection'
import { saveItem } from '@/utils/storage'

// localStorage mock
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}
global.localStorage = localStorageMock
Object.defineProperty(window, 'localStorage', { value: localStorageMock })

function createStore (collectedPoemIds = []) {
  return createVuexStore({
    strict: true,
    modules: {
      collection: {
        ...collectionModule,
        state: { collectedPoemIds: collectedPoemIds.slice() },
      },
    },
  })
}

function mountBadges (collectedPoemIds = []) {
  return mount(Badges, {
    global: { plugins: [createStore(collectedPoemIds), createBootstrap()] },
  })
}

describe('Badges.vue', () => {
  beforeEach(() => {
    // mockClear() は呼び出し履歴しか消さず、mockImplementation() で差し替えた実装が後続のテストに残る。
    // getItem は実装を差し替えるテストがあるため、mockReset() で実装まで初期化する。
    localStorageMock.getItem.mockReset()
    // 書き込みに失敗したテストの値がメモリに残るため、書き込みを成功させて消す
    saveItem('unlockedBadgeIds', '')
    localStorageMock.setItem.mockClear()
    localStorageMock.removeItem.mockClear()
  })

  it('should render correct title', () => {
    const wrapper = mountBadges()
    expect(wrapper.find('h2').text()).toContain('バッジコレクション')
  })

  it('should calculate total badges correctly', () => {
    const wrapper = mountBadges()
    expect(wrapper.vm.totalBadges).toBe(7)
  })

  it('should calculate unlocked count correctly', () => {
    const wrapper = mountBadges()
    wrapper.vm.unlockedBadgeIds = ['beginner', 'learner', 'enthusiast']
    expect(wrapper.vm.unlockedCount).toBe(3)
  })

  it('should calculate badge rate correctly', () => {
    const wrapper = mountBadges()
    wrapper.vm.unlockedBadgeIds = ['beginner', 'learner']
    expect(wrapper.vm.badgeRate).toBe(29) // 2/7 = 28.57% -> 29%
  })

  it('should identify unlocked badges', () => {
    const wrapper = mountBadges()
    wrapper.vm.unlockedBadgeIds = ['beginner', 'master']
    expect(wrapper.vm.isUnlocked('beginner')).toBe(true)
    expect(wrapper.vm.isUnlocked('master')).toBe(true)
    expect(wrapper.vm.isUnlocked('learner')).toBe(false)
  })

  it('should filter badges by rarity', () => {
    const wrapper = mountBadges()
    wrapper.vm.rarityFilter = 'common'
    const filteredBadges = wrapper.vm.filteredBadges
    expect(filteredBadges.every((b) => b.rarity === 'common')).toBe(true)
  })

  it('should show all badges when filter is "all"', () => {
    const wrapper = mountBadges()
    wrapper.vm.rarityFilter = 'all'
    expect(wrapper.vm.filteredBadges.length).toBe(7)
  })

  it('should show badge detail when Enter key is pressed on badge card', async () => {
    const wrapper = mountBadges()
    await wrapper.find('.badge-card').trigger('keydown.enter')
    expect(wrapper.vm.showModal).toBe(true)
  })

  it('should not show badge detail when Space key is pressed down (default scroll is prevented instead)', async () => {
    const wrapper = mountBadges()
    const event = new KeyboardEvent('keydown', {
      key: ' ',
      code: 'Space',
      cancelable: true,
      bubbles: true,
    })
    wrapper.find('.badge-card').element.dispatchEvent(event)
    await wrapper.vm.$nextTick()
    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.vm.showModal).toBe(false)
  })

  it('should show badge detail when Space key is released on badge card', async () => {
    const wrapper = mountBadges()
    await wrapper.find('.badge-card').trigger('keyup.space')
    expect(wrapper.vm.showModal).toBe(true)
  })

  it('should clear unlockedBadgeIds and localStorage if JSON.parse fails', () => {
    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

    // Set invalid JSON ONLY for 'unlockedBadgeIds' to avoid affecting other components that might use localStorage
    localStorageMock.getItem.mockImplementation((key) => {
      if (key === 'unlockedBadgeIds') return 'invalid-json'
      return null
    })

    // mountBadges triggers mounted() -> loadUnlockedBadges()
    const wrapper = mountBadges()

    // Assert error was logged
    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to parse unlockedBadgeIds from localStorage:',
      expect.any(Error)
    )
    expect(consoleSpy).toHaveBeenCalledTimes(1)

    // Assert array is reset
    expect(wrapper.vm.unlockedBadgeIds).toEqual([])

    // Assert localStorage.removeItem was called
    expect(localStorageMock.removeItem).toHaveBeenCalledWith('unlockedBadgeIds')
    expect(localStorageMock.removeItem).toHaveBeenCalledTimes(1)

    consoleSpy.mockRestore()
  })

  it.each(['null', '{}', '"abc"', '1'])('unlockedBadgeIds が %s でも画面を表示して削除する', async (saved) => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    localStorageMock.getItem.mockImplementation((key) => (key === 'unlockedBadgeIds' ? saved : null))

    const wrapper = mountBadges()
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('.badge-card')).toHaveLength(7)
    expect(wrapper.vm.unlockedBadgeIds).toEqual([])
    expect(localStorageMock.removeItem).toHaveBeenCalledWith('unlockedBadgeIds')
  })

  it('unlockedBadgeIds の重複と存在しない ID を除いて保存し直す', () => {
    localStorageMock.getItem.mockImplementation((key) => (
      key === 'unlockedBadgeIds' ? '["beginner","beginner","unknown",1]' : null
    ))

    const wrapper = mountBadges()

    expect(wrapper.vm.unlockedCount).toBe(1)
    expect(localStorageMock.setItem).toHaveBeenCalledWith('unlockedBadgeIds', '["beginner"]')
  })

  it('unlockedBadgeIds の保存し直しに失敗しても記録を削除しない', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    localStorageMock.getItem.mockImplementation((key) => (
      key === 'unlockedBadgeIds' ? '["beginner","beginner"]' : null
    ))
    localStorageMock.setItem.mockImplementationOnce(() => {
      throw new Error('QuotaExceededError')
    })

    const wrapper = mountBadges()

    expect(wrapper.vm.unlockedBadgeIds).toEqual(['beginner'])
    expect(localStorageMock.removeItem).not.toHaveBeenCalled()
  })

  it.each([
    [4, []],
    [5, ['beginner']],
    [99, ['beginner', 'learner', 'enthusiast', 'apprentice', 'poet']],
    [100, ['beginner', 'learner', 'enthusiast', 'apprentice', 'poet', 'master', 'collector']],
  ])('%i 首おぼえたときに条件を満たすバッジだけを解除する', (count, expected) => {
    const wrapper = mountBadges(Array.from({ length: count }, (_, i) => i + 1))

    expect(wrapper.vm.unlockedBadgeIds).toEqual(expected)
  })

  it('すべてのバッジの condition.type に判定がある', () => {
    const unjudged = badges.filter((badge) => !Object.hasOwn(badgeJudges, badge.condition.type))

    expect(unjudged).toEqual([])
  })

  it('collection の必要数は、歌の総数を超えない', () => {
    badges
      .filter((badge) => badge.condition.type === 'collection')
      .forEach((badge) => expect(badge.condition.count).toBeLessThanOrEqual(poems.length))
  })

  it('badge_count の必要数は、それ以外のバッジの数を超えない', () => {
    const others = badges.filter((badge) => badge.condition.type !== 'badge_count')

    badges
      .filter((badge) => badge.condition.type === 'badge_count')
      .forEach((badge) => expect(badge.condition.count).toBeLessThanOrEqual(others.length))
  })
})
