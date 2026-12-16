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
})
