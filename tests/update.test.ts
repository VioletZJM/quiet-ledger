// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { APP_VERSION, checkForUpdate, compareVersions, parseVersion } from '../src/features/update/checker'

test('版本号解析与比较', () => {
  expect(parseVersion('v0.3.0')).toEqual([0, 3, 0])
  expect(compareVersions('0.4.0', '0.3.0')).toBe(1)
  expect(compareVersions('v0.3.0', '0.3.0')).toBe(0)
  expect(compareVersions('0.2.9', '0.3.0')).toBe(-1)
  expect(APP_VERSION).toBe('0.3.0')
})

test('检测到更高版本时返回更新详情', async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        tag_name: 'v0.4.0',
        html_url: 'https://github.com/VioletZJM/quiet-ledger/releases/tag/v0.4.0',
        published_at: '2026-12-25T10:00:00Z',
        body: '新增更多冬日主题细节',
        assets: [
          {
            name: 'quiet-ledger_0.4.0_x64-setup.exe',
            browser_download_url: 'https://github.com/VioletZJM/quiet-ledger/releases/download/v0.4.0/quiet-ledger_0.4.0_x64-setup.exe',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const result = await checkForUpdate('0.3.0', mockFetch as typeof fetch)
  expect(result.status).toBe('available')
  if (result.status === 'available') {
    expect(result.latestVersion).toBe('0.4.0')
    expect(result.notes).toContain('冬日主题')
  }
})

test('已是最新版本时返回 latest', async () => {
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        tag_name: 'v0.3.0',
        html_url: 'https://github.com/VioletZJM/quiet-ledger/releases/tag/v0.3.0',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const result = await checkForUpdate('0.3.0', mockFetch as typeof fetch)
  expect(result.status).toBe('latest')
})

test('404 或未发布 Release 时返回友好提示', async () => {
  const mockFetch = async () => new Response('Not Found', { status: 404 })
  const result = await checkForUpdate('0.3.0', mockFetch as typeof fetch)
  expect(result.status).toBe('error')
  if (result.status === 'error') {
    expect(result.message).toContain('Release')
  }
})
