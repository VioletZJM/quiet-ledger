// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, expect, test, vi } from 'vitest'
import SnowOverlay from '../src/features/theme/SnowOverlay.vue'
import { getTheme } from '../src/features/theme/registry'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function setup(enabled = true) {
  const config = getTheme('winter-dark').effect
  if (config.kind !== 'snow') throw new Error('Expected snow')
  const pending = new Map<number, FrameRequestCallback>()
  let id = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    pending.set(++id, callback)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => pending.delete(key))
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('innerWidth', 1440)
  vi.stubGlobal('innerHeight', 900)
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  const clearRect = vi.fn()
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(function (this: HTMLCanvasElement) {
      return { canvas: this, clearRect, setTransform: vi.fn() } as unknown as CanvasRenderingContext2D
    })
  const wrapper = mount(SnowOverlay, { props: { enabled, config: { ...config, minParticles: 0, maxParticles: 0 } } })
  return { wrapper, pending, clearRect, hidden, getContext }
}

test.each([60, 120, 144])('%i Hz 下飘雪每秒绘制 30 次并限制高分屏画布大小', hz => {
  const { wrapper, pending, clearRect } = setup()
  const canvas = wrapper.get('canvas').element
  expect(canvas.width * canvas.height).toBeLessThanOrEqual(2_000_000)
  for (let i = 0; i < hz; i++) {
    expect(pending.size).toBe(1)
    const [id, tick] = [...pending][0]
    pending.delete(id)
    tick(i * 1000 / hz)
  }
  expect(clearRect).toHaveBeenCalledTimes(30)
  wrapper.unmount()
  expect(pending.size).toBe(0)
})

test('关闭时不创建画布上下文，失焦或隐藏暂停，恢复只启动一次', async () => {
  const { wrapper, pending, hidden, getContext } = setup(false)
  expect(getContext).not.toHaveBeenCalled()
  await wrapper.setProps({ enabled: true })
  expect(pending.size).toBe(1)
  window.dispatchEvent(new Event('blur'))
  expect(pending.size).toBe(0)
  window.dispatchEvent(new Event('focus'))
  expect(pending.size).toBe(1)
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  expect(pending.size).toBe(0)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('focus'))
  expect(pending.size).toBe(1)
  await wrapper.setProps({ enabled: false })
  expect(wrapper.get('canvas').element.width).toBe(0)
  expect(pending.size).toBe(0)
  await wrapper.setProps({ enabled: true })
  expect(pending.size).toBe(1)
  wrapper.unmount()
})
