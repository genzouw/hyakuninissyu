import { flushPromises, shallowMount } from '@vue/test-utils'
import { createStore as createVuexStore } from 'vuex'

global.SpeechSynthesisUtterance = function () {
  return { pitch: 1, lang: '', text: '' }
}
global.speechSynthesis = {
  cancel () {},
  speak () {},
}

const TimeAttack = require('@/components/TimeAttack').default

// HTMLMediaElement.prototype.play の差し替えを後で戻すための保存
const originalMediaPlay = HTMLMediaElement.prototype.play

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
      timeAttack: {
        namespaced: true,
        state: { remainingCards: 100 },
        getters: {
          formattedTime: () => '00:00.00',
        },
        actions: {
          startGame: jest.fn(),
          answerCard: jest.fn(),
          stopGame: jest.fn(),
        },
      },
    },
  })
  store.dispatch = dispatch
  return { store, dispatch }
}

function mountWithQuestion (questionData) {
  const { store, dispatch } = createStore()
  document.body.innerHTML =
    '<audio id="right-sound"></audio><audio id="wrong-sound"></audio>'
  HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined)
  const wrapper = shallowMount(TimeAttack, {
    global: {
      plugins: [store],
      mocks: {
        // clickAnswer の最終問題分岐で $router.push を呼ぶため、テスト拡張時の
        // TypeError を防ぐ目的で防御的に stub する。
        $router: { push: jest.fn() },
      },
    },
  })
  // mounted 内の loadQuestion() が questionData を上書きするため、
  // テスト用の値は mounted 完了後に再代入する必要がある。
  const vm = wrapper.vm
  vm.questionData = questionData
  vm.thinking = true
  vm.enableSpeak = false
  return { wrapper, vm, dispatch }
}

describe('TimeAttack.vue', () => {
  afterEach(() => {
    // mountWithQuestion 内で書き換えた DOM とグローバル HTMLMediaElement を
    // 後続テストへ漏れさせない。
    document.body.innerHTML = ''
    HTMLMediaElement.prototype.play = originalMediaPlay
  })

  describe('clickAnswer', () => {
    it('should dispatch collection/addCollectedPoem when answer is correct', () => {
      const { vm, dispatch } = mountWithQuestion({
        id: 7,
        question: 'q',
        answer: 'a',
        choices: ['a', 'b', 'c', 'd'],
      })
      vm.choice = 'a'
      vm.clickAnswer()
      expect(dispatch).toHaveBeenCalledWith('collection/addCollectedPoem', 7)
    })

    it('should NOT dispatch collection/addCollectedPoem when answer is wrong', () => {
      const { vm, dispatch } = mountWithQuestion({
        id: 7,
        question: 'q',
        answer: 'a',
        choices: ['a', 'b', 'c', 'd'],
      })
      vm.choice = 'b'
      vm.clickAnswer()
      expect(dispatch).not.toHaveBeenCalledWith(
        'collection/addCollectedPoem',
        expect.anything()
      )
    })

    it('should increment score on correct answer', () => {
      const { vm } = mountWithQuestion({
        id: 1,
        question: 'q',
        answer: 'a',
        choices: ['a'],
      })
      vm.choice = 'a'
      const before = vm.score
      vm.clickAnswer()
      expect(vm.score).toBe(before + 1)
    })

    it.each([
      ['a', 'right-sound'],
      ['b', 'wrong-sound'],
    ])('should play the matching sound for choice %s', (choice, soundId) => {
      const { vm } = mountWithQuestion({
        id: 7,
        question: 'q',
        answer: 'a',
        choices: ['a', 'b', 'c', 'd'],
      })
      vm.choice = choice
      vm.clickAnswer()
      expect(HTMLMediaElement.prototype.play.mock.contexts).toEqual([
        document.getElementById(soundId),
      ])
    })

    it('should keep the game going when the sound is rejected', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
      const error = new DOMException('', 'AbortError')
      const { vm } = mountWithQuestion({
        id: 7,
        question: 'q',
        answer: 'a',
        choices: ['a', 'b', 'c', 'd'],
      })
      HTMLMediaElement.prototype.play.mockRejectedValue(error)
      vm.choice = 'a'
      vm.clickAnswer()
      await flushPromises()
      expect(vm.score).toBe(1)
      expect(vm.thinking).toBe(false)
      expect(warn).toHaveBeenCalledWith('効果音を再生できませんでした', error)
      warn.mockRestore()
    })
  })
})
