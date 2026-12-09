import { shallowMount } from '@vue/test-utils'
import { createStore as createVuexStore } from 'vuex'

global.SpeechSynthesisUtterance = function () {
  return { pitch: 1, lang: '', text: '' }
}
global.speechSynthesis = {
  cancel () {},
  speak () {},
}

const AIBattle = require('@/components/AIBattle').default

function createStore () {
  const dispatch = jest.fn()
  const store = createVuexStore({
    strict: true,
    modules: {
      collection: {
        namespaced: true,
        state: { collectedPoemIds: [] },
        actions: { addCollectedPoem: jest.fn() },
      },
    },
  })
  store.dispatch = dispatch
  return { store, dispatch }
}

function setup ({ correctIndex = 1, currentQuestionId = 1 } = {}) {
  const { store, dispatch } = createStore()
  const wrapper = shallowMount(AIBattle, {
    global: {
      plugins: [store],
      mocks: {
        $router: { push: jest.fn() },
      },
    },
  })
  const vm = wrapper.vm
  vm.canAnswer = true
  vm.roundFinished = false
  vm.correctAnswerIndex = correctIndex
  vm.currentQuestion = { id: currentQuestionId, question: 'q', answer: 'a' }
  vm.aiTimeout = null
  vm.enableSpeak = false
  return { wrapper, vm, dispatch }
}

describe('AIBattle.vue', () => {
  describe('selectAnswer', () => {
    it('should dispatch collection/addCollectedPoem when player answer is correct', () => {
      const { vm, dispatch } = setup({
        correctIndex: 1,
        currentQuestionId: 25,
      })
      vm.selectAnswer(1)
      expect(dispatch).toHaveBeenCalledWith('collection/addCollectedPoem', 25)
    })

    it('should NOT dispatch when player answer is wrong', () => {
      const { vm, dispatch } = setup({
        correctIndex: 1,
        currentQuestionId: 25,
      })
      vm.selectAnswer(2)
      expect(dispatch).not.toHaveBeenCalledWith(
        'collection/addCollectedPoem',
        expect.anything()
      )
    })

    it('should increment playerScore on correct answer', () => {
      const { vm } = setup({ correctIndex: 0, currentQuestionId: 1 })
      const before = vm.playerScore
      vm.selectAnswer(0)
      expect(vm.playerScore).toBe(before + 1)
    })
  })

  describe('画面を離れた後のタイマー', () => {
    const COUNTDOWN_MS = 3000
    // 10 問すべてが AI の回答で進んでも結果画面まで到達する長さ
    const WHOLE_GAME_MS = 200000

    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
      jest.restoreAllMocks()
    })

    // aiRandom が 0 なら AI は正解し、0.99 なら不正解になる
    function startBattle ({ aiRandom = 0 } = {}) {
      jest.spyOn(AIBattle.methods, 'getSecureRandom').mockReturnValue(aiRandom)
      const speak = jest.spyOn(global.speechSynthesis, 'speak')
      const { wrapper, vm } = setup()
      vm.enableSpeak = true
      vm.startGame()
      return { wrapper, vm, speak, push: vm.$router.push }
    }

    it('should NOT read the question when left during the countdown', async () => {
      const { wrapper, speak } = startBattle()

      wrapper.unmount()
      await jest.advanceTimersByTimeAsync(COUNTDOWN_MS)

      expect(speak).not.toHaveBeenCalled()
    })

    it('should NOT move to the result when left during the countdown', async () => {
      const { wrapper, push } = startBattle()

      wrapper.unmount()
      await jest.advanceTimersByTimeAsync(WHOLE_GAME_MS)

      expect(push).not.toHaveBeenCalled()
    })

    it('should NOT let the AI answer when left while it is thinking', async () => {
      const { wrapper, vm, push } = startBattle()
      await jest.advanceTimersByTimeAsync(COUNTDOWN_MS)
      expect(vm.aiTimeout).not.toBeNull()

      wrapper.unmount()
      await jest.advanceTimersByTimeAsync(WHOLE_GAME_MS)

      expect(vm.aiScore).toBe(0)
      expect(push).not.toHaveBeenCalled()
    })

    // 次の問題へ進む 2 秒の待機は、ラウンドの終わり方ごとに別の箇所で予約される
    it.each([
      {
        winner: 'player',
        aiRandom: 0,
        finishRound: async (vm) => {
          vm.selectAnswer(vm.correctAnswerIndex)
        },
      },
      {
        winner: 'ai',
        aiRandom: 0,
        finishRound: async () => {
          await jest.advanceTimersToNextTimerAsync()
        },
      },
      {
        winner: null,
        aiRandom: 0.99,
        finishRound: async (vm) => {
          vm.selectAnswer((vm.correctAnswerIndex + 1) % vm.choices.length)
          await jest.advanceTimersToNextTimerAsync()
        },
      },
    ])('should NOT move to the result when left right after the last round (winner: $winner)', async ({ winner, aiRandom, finishRound }) => {
      const { wrapper, vm, push } = startBattle({ aiRandom })
      vm.currentQuestionIndex = 9
      await jest.advanceTimersByTimeAsync(COUNTDOWN_MS)
      await finishRound(vm)
      expect(vm.roundFinished).toBe(true)
      expect(vm.winner).toBe(winner)

      wrapper.unmount()
      await jest.advanceTimersByTimeAsync(WHOLE_GAME_MS)

      expect(push).not.toHaveBeenCalled()
    })
  })
})
