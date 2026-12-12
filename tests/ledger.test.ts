import { describe, expect, test } from 'vitest'
import { parseCents, validDate, monthDays, totals, validateDraft } from '../src/domain/ledger'

describe('金额与日期', () => {
  test('十进制文本精确转整数分', () => {
    expect(parseCents('0.10') + parseCents('0.20')).toBe(30)
    expect(parseCents('18')).toBe(1800)
  })
  test.each(['', '0', '-1', '1.111','1e3', 'Infinity', '1000000000'])('拒绝非法输入 %s', (input) => {
    expect(() => parseCents(input)).toThrow()
  })
  test('自然日与闰年不会跨日', () => {
    expect(validDate('2024-02-29')).toBe(true)
    expect(validDate('2026-02-29')).toBe(false)
    expect(monthDays(2026,12).filter(d=>d.inMonth).map(d=>d.date)).toEqual(Array.from({length:31},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0')))
  })
  test('收入和转账不计支出', () => {
    const date='2026-12-12'
    expect(totals([{date,type:'income',amountCents:50000},{date,type:'expense',amountCents:1800},{date,type:'transfer',amountCents:20000}],date)).toEqual({count:3,expenseCents:1800})
  })
  test('禁止同一账户转账', () => {
    expect(() => validateDraft({date:'2026-12-12',type:'transfer',amount:'200',note:'',account:'微信',toAccount:'微信'})).toThrow(/不同/)
  })
})
