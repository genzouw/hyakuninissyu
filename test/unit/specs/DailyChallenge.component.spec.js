import { flushPromises, shallowMount } from '@vue/test-utils'
import DailyChallenge from '@/components/DailyChallenge'

global.SpeechSynthesisUtterance = function () {
  return { pitch: 1, lang: '', text: '' }
}
global.speechSynthesis = {
  cancel () {},
  speak () {},
}

// HTMLMediaElement.prototype.play の差し替えを後で戻すための保存
const originalMediaPlay = HTMLMediaElement.prototype.play

function mountChallenge () {
  const dispatch = jest.fn().mockResolvedValue(true)
  const wrapper = shallowMount(DailyChallenge, {
    global: {
      stubs: { 'router-link': true },
      mocks: {
        $store: { dispatch },
        $router: { push: jest.fn() },
      },
    },
  })
  return { wrapper, vm: wrapper.vm, dispatch }
}

describe('DailyChallenge.vue', () => {
  beforeEach(() => {
    localStorage.clear()
    HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined)
  })

  afterEach(() => {
    HTMLMediaElement.prototype.play = originalMediaPlay
  })

  describe('clickAnswer', () => {
    it('should play the right sound on a correct answer', async () => {
      const { vm } = mountChallenge()
      vm.choice = vm.questionData.answer
      await vm.clickAnswer()
      // テストでは 2 つの <audio> が属性まで同じになるため、toEqual ではなく参照で比べる
      const { contexts } = HTMLMediaElement.prototype.play.mock
      expect(contexts).toHaveLength(1)
      expect(contexts[0]).toBe(vm.$refs.rightSoundDaily)
    })

    it('should play the wrong sound on a wrong answer', async () => {
      const { vm, dispatch } = mountChallenge()
      vm.choice = 'wrong'
      await vm.clickAnswer()
      const { contexts } = HTMLMediaElement.prototype.play.mock
      expect(contexts).toHaveLength(1)
      expect(contexts[0]).toBe(vm.$refs.wrongSoundDaily)
      expect(dispatch).not.toHaveBeenCalled()
    })

    it('should add the poem to the collection while play() is still pending', async () => {
      HTMLMediaElement.prototype.play.mockReturnValue(new Promise(() => {}))
      const { vm, dispatch } = mountChallenge()
      vm.choice = vm.questionData.answer
      vm.clickAnswer()
      await flushPromises()
      expect(dispatch).toHaveBeenCalledWith(
        'collection/addCollectedPoem',
        vm.questionData.id
      )
      expect(vm.newlyCollectedCount).toBe(1)
    })
  })

  describe('クリア済みの画面で日付が変わる場合', () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 0, 31, 23, 59, 58) })
      localStorage.setItem('dailyChallengeLastCompleted', '2026-01-31')
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('should offer the next challenge exactly at midnight without starting it', async () => {
      const { wrapper, vm } = mountChallenge()

      jest.advanceTimersByTime(1000)
      await wrapper.vm.$nextTick()
      expect(wrapper.text()).toContain('今日のチャレンジクリア！')
      expect(wrapper.text()).toContain('0:00:01')

      jest.advanceTimersByTime(1000)
      await wrapper.vm.$nextTick()
      expect(wrapper.text()).not.toContain('今日のチャレンジクリア！')
      expect(vm.questionList).toHaveLength(0)
      expect(jest.getTimerCount()).toBe(0)

      await wrapper.get('button').trigger('click')
      expect(vm.challengeDate).toBe('2026-02-01')
      expect(wrapper.text()).toContain('1 / 5')
    })

    it('should not start again when completed in another tab', async () => {
      const { wrapper, vm } = mountChallenge()
      jest.advanceTimersByTime(2000)
      await wrapper.vm.$nextTick()

      localStorage.setItem('dailyChallengeLastCompleted', '2026-02-01')
      await wrapper.get('button').trigger('click')

      expect(wrapper.text()).toContain('今日のチャレンジクリア！')
      expect(vm.questionList).toHaveLength(0)
      expect(jest.getTimerCount()).toBe(1)
    })
  })

  describe('連続日数の表示', () => {
    beforeEach(() => {
      jest.useFakeTimers({ now: new Date(2026, 2, 1, 12, 0, 0) })
      localStorage.setItem('dailyChallengeStreak', '7')
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it.each([
      ['前日', '2026-02-28', 5, 7, 8],
      ['前日', '2026-02-28', 4, 7, 0],
      ['前々日', '2026-02-27', 5, 0, 1],
      ['前々日', '2026-02-27', 4, 0, 0],
    ])('should show the streak when last completed on %s (%s) with score %i', async (_label, lastCompleted, score, shown, next) => {
      localStorage.setItem('dailyChallengeLastCompleted', lastCompleted)
      const { wrapper, vm } = mountChallenge()
      await vm.$nextTick()
      expect(wrapper.text()).toContain(`🔥 ${shown}日連続`)

      vm.currentQuestionIndex = 4
      vm.score = score
      vm.clickNext()
      expect(vm.$router.push).toHaveBeenCalledWith(expect.objectContaining({
        params: expect.objectContaining({ streak: next, previousStreak: shown }),
      }))
    })
  })
})
