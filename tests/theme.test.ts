// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, test } from 'vitest'
import App from '../src/features/ledger/LedgerHome.vue'
import { memoryStore } from '../src/data/store'
import { getTheme, listThemes, registerTheme } from '../src/features/theme/registry'

const now = new Date(2026, 11, 12, 20)

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-effects')
})

test('支持夜雪与晨雪双模式切换并记住选择', async () => {
  const w = mount(App, { props: { store: memoryStore(), now } })
  await flushPromises()
  expect(document.documentElement.dataset.theme).toBe('winter-dark')
  expect(w.get('[data-testid="theme-toggle"]').text()).toContain('夜雪')

  await w.get('[data-testid="theme-toggle"]').trigger('click')
  await flushPromises()
  expect(document.documentElement.dataset.theme).toBe('winter-light')
  expect(w.get('[data-testid="theme-toggle"]').text()).toContain('晨雪')
  expect(window.localStorage.getItem('quiet-ledger:theme')).toBe('winter-light')
})

test('支持飘雪特效开关并持久化状态', async () => {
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

test('主题注册表支持扩展新主题', () => {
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
})
