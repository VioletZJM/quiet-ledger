// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, test } from 'vitest'
import App from '../src/features/ledger/LedgerHome.vue'
import { memoryStore } from '../src/data/store'
import { getTheme, listThemes, registerTheme, resolveThemeId } from '../src/features/theme/registry'

const now = new Date(2026, 11, 12, 20)

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-effects')
})

test('默认启用夜雪主题并回退未知主题', async () => {
  window.localStorage.setItem('quiet-ledger:theme', 'winter-light')
  const w = mount(App, { props: { store: memoryStore(), now } })
  await flushPromises()
  expect(resolveThemeId('winter-light')).toBe('winter-dark')
  expect(document.documentElement.dataset.theme).toBe('winter-dark')
  expect(w.find('[data-testid="theme-toggle"]').exists()).toBe(false)
})

test('支持飘雪与冰霜特效开关并持久化状态', async () => {
  const w = mount(App, { props: { store: memoryStore(), now } })
  await flushPromises()
  expect(document.documentElement.dataset.effects).toBe('on')
  expect(w.get('[data-testid="effects-toggle"]').attributes('aria-pressed')).toBe('true')

  await w.get('[data-testid="effects-toggle"]').trigger('click')
  await flushPromises()
  expect(document.documentElement.dataset.effects).toBe('off')
  expect(w.get('[data-testid="effects-toggle"]').attributes('aria-pressed')).toBe('false')
  expect(window.localStorage.getItem('quiet-ledger:effects')).toBe('off')
})

test('注册第二个主题后自动显示切换按钮', async () => {
  const before = listThemes().length
  registerTheme({
    id: 'test-spring',
    label: '春樱测试',
    shortLabel: '春樱',
    icon: '✿',
    colorScheme: 'light',
    surfaceBg: '#fff5f7',
    effect: { kind: 'none' },
  })
  expect(listThemes().length).toBe(before + 1)
  expect(getTheme('test-spring').shortLabel).toBe('春樱')

  const w = mount(App, { props: { store: memoryStore(), now } })
  await flushPromises()
  expect(w.get('[data-testid="theme-toggle"]').text()).toContain('夜雪')
  await w.get('[data-testid="theme-toggle"]').trigger('click')
  await flushPromises()
  expect(document.documentElement.dataset.theme).toBe('test-spring')
  expect(window.localStorage.getItem('quiet-ledger:theme')).toBe('test-spring')
})
