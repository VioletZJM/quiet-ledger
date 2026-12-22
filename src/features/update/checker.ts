import { invoke } from '@tauri-apps/api/core'
import { isDesktop } from '../../data/store'

export const REPO_RELEASES_URL = 'https://github.com/VioletZJM/quiet-ledger/releases'
export const RELEASES_API_URL = 'https://api.github.com/repos/VioletZJM/quiet-ledger/releases/latest'

export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.3.0'

export interface ReleaseAsset {
  name: string
  browser_download_url: string
  size?: number
}

export interface GitHubRelease {
  tag_name: string
  name?: string | null
  html_url: string
  published_at?: string | null
  body?: string | null
  assets?: ReleaseAsset[]
}

export type UpdateCheckResult =
  | {
      status: 'available'
      currentVersion: string
      latestVersion: string
      releaseUrl: string
      downloadUrl: string | null
      downloadName: string | null
      publishedAt: string | null
      notes: string
    }
  | {
      status: 'latest'
      currentVersion: string
      latestVersion: string
      releaseUrl: string
    }
  | {
      status: 'error'
      currentVersion: string
      message: string
      releaseUrl: string
    }

export function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '')
}

export function parseVersion(raw: string): [number, number, number] | null {
  const match = normalizeVersion(raw).match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a)
  const pb = parseVersion(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1
  }
  return 0
}

function safeReleaseUrl(url: string | undefined): string {
  if (url && url.startsWith('https://github.com/VioletZJM/quiet-ledger/')) return url
  return REPO_RELEASES_URL
}

function pickInstallerAsset(assets: ReleaseAsset[] | undefined): ReleaseAsset | null {
  if (!assets?.length) return null
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : ''
  const isMac = ua.includes('mac')
  const isWin = ua.includes('win')
  const matched = assets.find(asset => {
    const lower = asset.name.toLowerCase()
    if (!asset.browser_download_url.startsWith('https://github.com/VioletZJM/quiet-ledger/')) return false
    if (isMac) return lower.endsWith('.dmg')
    if (isWin) return lower.endsWith('.exe')
    return false
  })
  return matched ?? null
}

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export async function checkForUpdate(
  currentVersion = APP_VERSION,
  fetcher: typeof fetch = fetch,
): Promise<UpdateCheckResult> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetcher(RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    })
    if (response.status === 404) {
      return {
        status: 'error',
        currentVersion,
        message: '暂未检测到已发布的公开 Release（可能尚未发布 Release，或仓库当前为私有状态）。',
        releaseUrl: REPO_RELEASES_URL,
      }
    }
    if (!response.ok) {
      return {
        status: 'error',
        currentVersion,
        message: `检查更新失败（GitHub 返回 HTTP ${response.status}），可手动前往 Release 页面查看。`,
        releaseUrl: REPO_RELEASES_URL,
      }
    }
    const release = (await response.json()) as GitHubRelease
    const latestVersion = normalizeVersion(release.tag_name ?? '')
    const releaseUrl = safeReleaseUrl(release.html_url)
    if (!parseVersion(latestVersion)) {
      return {
        status: 'error',
        currentVersion,
        message: '未能识别最新版本号，请前往 GitHub Release 页面手动查看。',
        releaseUrl,
      }
    }
    if (compareVersions(latestVersion, currentVersion) > 0) {
      const asset = pickInstallerAsset(release.assets)
      return {
        status: 'available',
        currentVersion,
        latestVersion,
        releaseUrl,
        downloadUrl: asset?.browser_download_url ?? null,
        downloadName: asset?.name ?? null,
        publishedAt: formatDate(release.published_at),
        notes: (release.body ?? '').trim().slice(0, 600),
      }
    }
    return {
      status: 'latest',
      currentVersion,
      latestVersion,
      releaseUrl,
    }
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError'
    return {
      status: 'error',
      currentVersion,
      message: aborted
        ? '请求 GitHub 超时，请稍后再试或直接打开 Release 页面。'
        : '暂时无法连接 GitHub，请确认网络可用，或手动打开 Release 页面。',
      releaseUrl: REPO_RELEASES_URL,
    }
  } finally {
    window.clearTimeout(timer)
  }
}

export async function openReleaseUrl(url: string): Promise<void> {
  const target = safeReleaseUrl(url)
  if (isDesktop()) {
    await invoke('open_release_url', { url: target })
    return
  }
  window.open(target, '_blank', 'noopener,noreferrer')
}
