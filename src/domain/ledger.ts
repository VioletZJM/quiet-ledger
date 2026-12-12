export type Kind = 'expense'|'income'|'transfer'
export type Entry = {id:string; date:string; type:Kind; amountCents:number; note:string; account:string; toAccount:string|null}
export type Draft = {date:string; type:Kind; amount:string; note:string; account:string; toAccount:string}
export type Snapshot = {version:1; entries:Entry[]; done:string[]}
export const accounts = ['微信','支付宝','银行卡','现金','信用卡','其他'] as const
export const types = {expense:'支出',income:'收入',transfer:'转账'} as const
export function dateKey(y:number,m:number,d:number) {
  return [String(y).padStart(4,'0'),String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-')
}
export function localToday(now = new Date()) {return dateKey(now.getFullYear(),now.getMonth()+1,now.getDate())}
export function validDate(s:string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y,m,d]=s.split('-').map(Number)
  if (y<1900||y>9999||m<1||m>12||d<1) return false
  return d<=new Date(Date.UTC(y,m,0)).getUTCDate()
}
export function monthDays(y:number,m:number) {
  const first=new Date(Date.UTC(y,m-1,1))
  const offset=(first.getUTCDay()+6)%7
  return Array.from({length:42},(_,i)=>{
    const d=new Date(Date.UTC(y,m-1,1+i-offset))
    return {date:dateKey(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate()),day:d.getUTCDate(),inMonth:d.getUTCMonth()===m-1}
  })
}
export function parseCents(text:string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text.trim())) throw Error('请输入正金额，最多两位小数')
  const [whole,decimal='']=text.trim().split('.')
  const cents=Number(whole)*100+Number(decimal.padEnd(2,'0'))
  if(cents===0) throw Error('金额必须大于零')
  return cents
}
export function amountText(cents:number) {return (cents/100).toFixed(2)}
export function money(cents:number) {return '¥'+new Intl.NumberFormat('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(cents/100)}
export function validateDraft(d:Draft):Omit<Entry,'id'> {
  if(!validDate(d.date)) throw Error('日期无效')
  if(!Object.hasOwn(types,d.type)) throw Error('流水类型无效')
  if(!d.account || !accounts.some(a=>a===d.account)) throw Error(d.type==='income'?'请选择入账方式':'请选择付款或转出方式')
  if(d.type==='transfer' && (!accounts.some(a=>a===d.toAccount)||d.toAccount===d.account)) throw Error('请选择不同的转出和转入方式')
  const note=d.note.trim()
  if(d.type!=='transfer' && !note) throw Error('请输入用途或收入来源')
  if([...note].length>100) throw Error('说明最多 100 字')
  return {date:d.date,type:d.type,amountCents:parseCents(d.amount),note,account:d.account,toAccount:d.type==='transfer'?d.toAccount:null}
}
export function totals(entries:Pick<Entry,'date'|'type'|'amountCents'>[],date?:string) {
  let count=0,expenseCents=0
  for(const item of entries) if(!date||item.date===date) {
    count++
    if(item.type==='expense') expenseCents+=item.amountCents
  }
  return {count,expenseCents}
}
