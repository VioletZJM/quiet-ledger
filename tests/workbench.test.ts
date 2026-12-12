// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { expect, test } from 'vitest'
import App from '../src/features/ledger/LedgerHome.vue'
import { memoryStore } from '../src/data/store'
const now=new Date(2026,11,12,20)
test('记账后日历更新，确认和编辑可见',async()=>{
  const store=memoryStore()
  const w=mount(App,{props:{store,now}})
  await flushPromises()
  await w.get('[data-testid="amount"]').setValue('18.00')
  await w.get('[data-testid="note"]').setValue('晚饭')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[data-date="2026-12-12"]').text()).toContain('¥18.00')
  await w.get('[data-testid="done"]').trigger('click')
  await flushPromises()
  expect(w.get('[data-date="2026-12-12"]').text()).toContain('✓')
  await w.get('[data-testid="edit"]').trigger('click')
  await w.get('[data-testid="amount"]').setValue('19.00')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[data-date="2026-12-12"]').text()).toContain('¥19.00')
  expect(w.get('[data-date="2026-12-12"]').text()).not.toContain('✓')
})
test('空白日期可以明确确认零花费',async()=>{
  const w=mount(App,{props:{store:memoryStore(),now}})
  await flushPromises()
  expect(w.get('[data-date="2026-12-12"]').text()).not.toContain('¥')
  await w.get('[data-testid="done"]').trigger('click')
  await flushPromises()
  expect(w.get('[data-date="2026-12-12"]').text()).toContain('¥0.00')
})
test('写入失败保留表单且不更新合计',async()=>{
  const store=memoryStore()
  store.save=async()=>{throw Error('磁盘写入失败')}
  const w=mount(App,{props:{store,now}})
  await flushPromises()
  await w.get('[data-testid="amount"]').setValue('18')
  await w.get('[data-testid="note"]').setValue('晚饭')
  await w.get('form').trigger('submit')
  await flushPromises()
  expect(w.get('[role="alert"]').text()).toContain('磁盘写入失败')
  expect((w.get('[data-testid="amount"]').element as HTMLInputElement).value).toBe('18')
  expect(w.get('[data-date="2026-12-12"]').text()).not.toContain('¥')
})
