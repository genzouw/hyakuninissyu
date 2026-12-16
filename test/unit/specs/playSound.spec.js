import { flushPromises } from '@vue/test-utils'
import { playSound } from '@/utils/playSound'

describe('playSound', () => {
  it('should play the given audio without returning a promise', () => {
    const audio = { play: jest.fn().mockResolvedValue(undefined) }
    expect(playSound(audio)).toBeUndefined()
    expect(audio.play).toHaveBeenCalledTimes(1)
  })

  it('should only warn when play() is rejected', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const error = new DOMException('', 'NotSupportedError')
    playSound({ play: jest.fn().mockRejectedValue(error) })
    await flushPromises()
    expect(warn).toHaveBeenCalledWith('効果音を再生できませんでした', error)
    warn.mockRestore()
  })
})
