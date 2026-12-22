<script setup lang="ts">
import { ref } from 'vue'
import { APP_VERSION, openReleaseUrl, type UpdateCheckResult } from './checker'

defineProps<{
  checking: boolean
  result: UpdateCheckResult | null
}>()

const emit = defineEmits<{
  close: []
  recheck: []
}>()

const openError = ref('')

async function openUrl(url: string) {
  openError.value = ''
  try {
    await openReleaseUrl(url)
  } catch (err) {
    openError.value = err instanceof Error ? err.message : String(err)
  }
}
</script>

<template>
  <div class="overlay" role="dialog" aria-modal="true" aria-label="检查更新" @click.self="emit('close')">
    <div class="panel confirm update-dialog">
      <h2>检查更新</h2>
      <p class="muted update-version">当前版本：v{{ APP_VERSION }}</p>

      <p v-if="checking" class="update-status">正在检查 GitHub 最新 Release…</p>

      <template v-else-if="result?.status === 'available'">
        <p class="update-highlight">发现新版本：<strong>v{{ result.latestVersion }}</strong><span v-if="result.publishedAt" class="muted">（{{ result.publishedAt }}）</span></p>
        <pre v-if="result.notes" class="update-notes">{{ result.notes }}</pre>
        <p class="muted update-tip">下载后直接覆盖安装即可，本地账本数据会保留；升级前建议先点「导出备份」。</p>
        <p v-if="openError" class="error" role="alert">{{ openError }}</p>
        <div class="form-actions">
          <button type="button" @click="emit('close')">稍后再说</button>
          <button v-if="result.downloadUrl" type="button" class="primary" @click="openUrl(result.downloadUrl)">下载 {{ result.downloadName }}</button>
          <button type="button" :class="{ primary: !result.downloadUrl }" @click="openUrl(result.releaseUrl)">前往 GitHub Release</button>
        </div>
      </template>

      <template v-else-if="result?.status === 'latest'">
        <p class="notice update-status">✓ 当前已是最新版本（v{{ result.currentVersion }}）。</p>
        <p v-if="openError" class="error" role="alert">{{ openError }}</p>
        <div class="form-actions">
          <button type="button" @click="openUrl(result.releaseUrl)">查看历史版本</button>
          <button type="button" class="primary" @click="emit('close')">知道了</button>
        </div>
      </template>

      <template v-else-if="result?.status === 'error'">
        <p class="update-status">{{ result.message }}</p>
        <p v-if="openError" class="error" role="alert">{{ openError }}</p>
        <div class="form-actions">
          <button type="button" @click="emit('recheck')">重试</button>
          <button type="button" class="primary" @click="openUrl(result.releaseUrl)">打开 GitHub Releases</button>
          <button type="button" @click="emit('close')">关闭</button>
        </div>
      </template>
    </div>
  </div>
</template>
