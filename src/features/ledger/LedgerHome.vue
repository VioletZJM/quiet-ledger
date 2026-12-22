<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { accounts, amountText, dateKey, localToday, money, monthDays, totals, types, validateDraft, type Draft, type Entry, type Kind, type Snapshot } from '../../domain/ledger'
import type { Store } from '../../data/store'
import SnowOverlay from '../theme/SnowOverlay.vue'
import SnowCap from '../theme/SnowCap.vue'
import FrostFrame from '../theme/FrostFrame.vue'
import { useTheme } from '../theme/useTheme'
import UpdateModal from '../update/UpdateModal.vue'
import { APP_VERSION, checkForUpdate, type UpdateCheckResult } from '../update/checker'
const props=defineProps<{store:Store;now?:Date;preview?:boolean}>()
const { themes, currentTheme, effectsEnabled, cycleTheme, toggleEffects } = useTheme()
const updateOpen=ref(false), updateChecking=ref(false), updateResult=ref<UpdateCheckResult|null>(null)
async function runUpdateCheck(){
  updateOpen.value=true
  if(updateChecking.value) return
  updateChecking.value=true
  updateResult.value=null
  try{updateResult.value=await checkForUpdate()}finally{updateChecking.value=false}
}
const today=localToday(props.now)
const [initialYear,initialMonth]=today.split('-').map(Number)
const year=ref(initialYear), month=ref(initialMonth), selected=ref(today)
const state=ref<Snapshot>({version:1,entries:[],done:[]})
const ready=ref(false), busy=ref(false), issue=ref(''), notice=ref('')
const editing=ref(''), amountInput=ref<HTMLInputElement>(), fileInput=ref<HTMLInputElement>()
const draft=reactive<Draft>({date:today,type:'expense',amount:'',note:'',account:'微信',toAccount:'支付宝'})
const restoreCandidate=ref<{raw:string;data:Snapshot;name:string}>()
const restoreRange=computed(()=>{
  const candidate=restoreCandidate.value
  if(!candidate) return ''
  const dates=[...candidate.data.entries.map(e=>e.date),...candidate.data.done].sort()
  return dates.length?dates[0]+' 至 '+dates.at(-1):'空账本'
})
const currentRows=computed(()=>state.value.entries.filter(e=>e.date===selected.value))
const doneDates=computed(()=>new Set(state.value.done))
const byDay=computed(()=>{
  const result=new Map<string,ReturnType<typeof totals>>()
  for(const row of state.value.entries){
    const item=result.get(row.date)??{count:0,expenseCents:0}
    item.count++
    if(row.type==='expense') item.expenseCents+=row.amountCents
    result.set(row.date,item)
  }
  return result
})
const monthSum=computed(()=>totals(state.value.entries.filter(e=>e.date.startsWith(dateKey(year.value,month.value,1).slice(0,7)))).expenseCents)
const items=computed(()=>monthDays(year.value,month.value).map(d=>({...d,data:byDay.value.get(d.date),done:doneDates.value.has(d.date)})))
const selectedHeading=computed(()=>{
  const [y,m,d]=selected.value.split('-').map(Number)
  return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,d)))
})
const selectedTotal=computed(()=>byDay.value.get(selected.value)?.expenseCents??0)
const isDone=computed(()=>doneDates.value.has(selected.value))
const active=computed(()=>ready.value&&!busy.value&&!restoreCandidate.value)
const weekdays=['周一','周二','周三','周四','周五','周六','周日']
const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)
onMounted(async()=>{try{state.value=await props.store.snapshot();ready.value=true}catch(e){issue.value='无法打开账本：'+errorText(e)}})
function resetForm(){
  editing.value='';draft.date=selected.value;draft.amount='';draft.note=''
}
function select(date:string){
  if(busy.value||restoreCandidate.value) return
  selected.value=date
  ;[year.value,month.value]=date.split('-').map(Number)
  issue.value='';notice.value='';resetForm()
}
function shift(n:number){
  const d=new Date(Date.UTC(year.value,month.value-1+n,1))
  if(d.getUTCFullYear()<1900||d.getUTCFullYear()>9999) return
  select(dateKey(d.getUTCFullYear(),d.getUTCMonth()+1,1))
}
async function perform(work:()=>Promise<void>){
  if(busy.value||!ready.value) return
  busy.value=true; issue.value='';notice.value=''
  try{await work()}catch(e){issue.value=errorText(e)}finally{busy.value=false}
}
async function submit(){
  await perform(async()=>{
    if(draft.date>today) throw Error('不能记未来日期的账')
    const entry={id:editing.value,...validateDraft(draft)}
    state.value=await props.store.save(entry)
    selectAfterSave(entry.date); notice.value='已保存'
  })
  await nextTick(); amountInput.value?.focus()
}
function selectAfterSave(date:string){
  selected.value=date
  ;[year.value,month.value]=date.split('-').map(Number)
  resetForm()
}
function edit(row:Entry){
  editing.value=row.id
  Object.assign(draft,{date:row.date,type:row.type,amount:amountText(row.amountCents),note:row.note,account:row.account,toAccount:row.toAccount??'支付宝'})
  nextTick(()=>amountInput.value?.focus())
}
async function remove(id:string){
  if(!window.confirm('删除这一笔流水？')) return
  await perform(async()=>{state.value=await props.store.delete(id);if(editing.value===id)resetForm();notice.value='已删除'})
}
async function mark(){
  await perform(async()=>{if(selected.value>today) return;state.value=await props.store.mark(selected.value,!isDone.value)})
}
async function exportBackup(){
  await perform(async()=>{if(await props.store.export()) notice.value='备份已导出'})
}
async function chooseFile(event:Event){
  const input=event.currentTarget as HTMLInputElement
  const file=input.files?.item(0);input.value=''
  if(!file) return
  await perform(async()=>{
    if(file.size>20*1024*1024) throw Error('备份超过 20 MB')
    const raw=await file.text()
    restoreCandidate.value={raw,data:await props.store.preview(raw),name:file.name}
  })
}
async function restore(){
  const file=restoreCandidate.value
  if(!file) return
  await perform(async()=>{
    state.value=await props.store.restore(file.raw)
    restoreCandidate.value=undefined
    resetForm();notice.value='备份已恢复'
  })
}
</script>

<template>
  <SnowOverlay v-if="currentTheme.effect.kind === 'snow'" :enabled="effectsEnabled" :config="currentTheme.effect" />
  <header class="app-header">
    <div class="title"><h1>记账本</h1><span class="version-badge" data-testid="app-version">v{{ APP_VERSION }}</span><span v-if="preview" class="preview">浏览器预览 · 不保存真实账</span></div>
    <div class="toolbar">
      <div class="theme-controls" role="group" aria-label="外观主题">
        <button v-if="themes.length > 1" type="button" class="theme-chip" data-testid="theme-toggle" :title="`切换主题（当前：${currentTheme.label}）`" @click="cycleTheme">{{ currentTheme.icon }} {{ currentTheme.shortLabel }}</button>
        <button v-if="currentTheme.effect.kind !== 'none'" type="button" class="theme-chip" data-testid="effects-toggle" :aria-pressed="effectsEnabled" :title="effectsEnabled ? '隐藏飘雪特效' : '开启飘雪特效'" @click="toggleEffects">❄ {{ effectsEnabled ? '飘雪' : '关雪' }}</button>
      </div>
      <span class="tool-divider" aria-hidden="true"></span>
      <button type="button" data-testid="check-update" :disabled="updateChecking" @click="runUpdateCheck">检查更新</button>
      <button :disabled="!active||preview" @click="exportBackup">导出备份</button><button :disabled="!active||preview" @click="fileInput?.click()">恢复备份</button><input ref="fileInput" type="file" accept=".json,application/json" hidden @change="chooseFile">
    </div>
  </header>
  <main class="layout">
    <section class="panel calendar" aria-label="月历">
      <FrostFrame :seed="1" />
      <SnowCap variant="wide" />
      <div class="calendar-bar">
        <button aria-label="上个月" :disabled="busy" @click="shift(-1)">‹ 上个月</button>
        <h2>{{ year }} 年 {{ month }} 月</h2>
        <div class="toolbar"><button :disabled="busy" @click="select(today)">今天</button><button aria-label="下个月" :disabled="busy" @click="shift(1)">下个月 ›</button></div>
      </div>
      <div class="grid">
        <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
        <button v-for="day in items" :key="day.date" type="button" class="day" :class="{outside:!day.inMonth,current:day.date===today,selected:day.date===selected}" :aria-pressed="day.date===selected" :data-date="day.date" @click="select(day.date)">
          <strong>{{ day.day }}</strong>
          <span v-if="day.data||day.done" class="day-amount">{{ money(day.data?.expenseCents??0) }}<span v-if="day.done" aria-label="已对账"> ✓</span></span>
        </button>
      </div>
      <footer class="calendar-foot"><span>✓ 已对账 · 空白表示没有记录</span><span>本月支出 <strong>{{ money(monthSum) }}</strong></span></footer>
    </section>
    <aside class="sidebar">
      <section class="panel daily">
        <FrostFrame :seed="2" />
        <SnowCap />
        <h2>{{ selectedHeading }}</h2>
        <p class="total">当日支出 <strong>{{ money(selectedTotal) }}</strong></p>
        <p v-if="!currentRows.length" class="muted empty">这天还没有流水。</p>
        <ul v-else class="entries">
          <li v-for="row in currentRows" :key="row.id">
            <div class="line"><b>{{ row.note||types[row.type] }}</b><small>{{ types[row.type] }} · {{ row.account }}<template v-if="row.toAccount"> → {{ row.toAccount }}</template></small></div>
            <strong>{{ row.type==='income'?'+':row.type==='expense'?'−':'' }}{{ money(row.amountCents) }}</strong>
            <button :disabled="!active" data-testid="edit" @click="edit(row)">编辑</button><button :disabled="!active" @click="remove(row.id)">删除</button>
          </li>
        </ul>
      </section>
      <section class="panel compose">
        <FrostFrame :seed="3" />
        <SnowCap />
        <form @submit.prevent="submit">
          <div class="segments" aria-label="流水类型"><button v-for="(label,kind) in types" :key="kind" type="button" :disabled="!active" :aria-pressed="draft.type===kind" @click="draft.type=kind as Kind">{{ label }}</button></div>
          <label v-if="editing">记账日期<input v-model="draft.date" type="date" :max="today" required></label>
          <label>金额<input ref="amountInput" v-model="draft.amount" data-testid="amount" inputmode="decimal" placeholder="0.00" maxlength="11" :disabled="!active" required></label>
          <label>{{ draft.type==='transfer'?'转出方式':draft.type==='income'?'入账方式':'付款方式' }}<select v-model="draft.account" :disabled="!active"><option v-for="a in accounts" :key="a">{{ a }}</option></select></label>
          <label v-if="draft.type==='transfer'">转入方式<select v-model="draft.toAccount" :disabled="!active"><option v-for="a in accounts" :key="a" :disabled="a===draft.account">{{ a }}</option></select></label>
          <label>{{ draft.type==='expense'?'用途':draft.type==='income'?'收入来源':'备注' }}<input v-model="draft.note" data-testid="note" :placeholder="draft.type==='expense'?'例如：晚饭':draft.type==='income'?'例如：工资':'选填'" maxlength="100" :disabled="!active" :required="draft.type!=='transfer'"></label>
          <div class="form-actions"><button v-if="editing" type="button" @click="resetForm">取消编辑</button><button class="primary" type="submit" :disabled="!active||draft.date>today">{{ editing?'保存修改':'保存' }}</button></div>
        </form>
        <p v-if="issue" class="error" role="alert">{{ issue }}</p>
        <p v-if="notice" class="notice" role="status">{{ notice }}</p>
      </section>
      <section class="panel check"><FrostFrame :seed="4" compact /><SnowCap variant="slim" /><button data-testid="done" :disabled="!active||selected>today" :aria-pressed="isDone" @click="mark">{{ isDone?'✓ 已对账 · 撤销标记':'今天记完了' }}</button></section>
    </aside>
  </main>
  <UpdateModal v-if="updateOpen" :checking="updateChecking" :result="updateResult" @close="updateOpen=false" @recheck="runUpdateCheck" />
  <div v-if="restoreCandidate" class="overlay" role="dialog" aria-modal="true" aria-label="恢复备份">
    <div class="panel confirm">
      <h2>确认恢复备份</h2><p>{{ restoreCandidate.name }}：{{ restoreCandidate.data.entries.length }} 笔流水，{{ restoreRange }}。</p>
      <p>恢复会替换当前账本，不会合并。应用会先保留现有账本的抢救备份。</p>
      <p v-if="issue" class="error">{{ issue }}</p>
      <div class="form-actions"><button :disabled="busy" @click="restoreCandidate=undefined">取消</button><button class="primary" :disabled="busy" @click="restore">确认替换并恢复</button></div>
    </div>
  </div>
</template>
