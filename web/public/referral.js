const code = decodeURIComponent(location.pathname.replace(/^\/r\//, '')).trim().toUpperCase()
const loadingState = document.getElementById('loadingState')
const invalidState = document.getElementById('invalidState')
const inviteState = document.getElementById('inviteState')

function show(element) {
  loadingState.classList.add('hidden')
  invalidState.classList.add('hidden')
  inviteState.classList.add('hidden')
  element.classList.remove('hidden')
}

async function init() {
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return show(invalidState)

  let result
  try {
    const response = await fetch(`/api/referral/${encodeURIComponent(code)}`, { cache: 'no-store' })
    if (!response.ok) return show(invalidState)
    result = await response.json()
  } catch {
    return show(invalidState)
  }
  if (!result.valid) return show(invalidState)

  document.getElementById('codeBox').textContent = code
  document.getElementById('openAppBtn').href = `plughub://ref/${encodeURIComponent(code)}`
  if (result.referrerName) {
    document.getElementById('referrerLine').textContent = `${result.referrerName} пригласил(а) вас в`
  }
  show(inviteState)
}

document.getElementById('copyCodeBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(code)
    const button = document.getElementById('copyCodeBtn')
    const original = button.textContent
    button.textContent = 'Скопировано'
    setTimeout(() => {
      button.textContent = original
    }, 1600)
  } catch {
    // Clipboard API может быть недоступно без HTTPS или разрешения пользователя.
  }
})

function setDownload(id, url) {
  const element = document.getElementById(id)
  if (!element) return
  if (url) {
    element.href = url
    element.classList.remove('hidden')
  } else {
    element.classList.add('hidden')
  }
}

async function refreshDownloads() {
  try {
    const response = await fetch('/api/releases/latest', { cache: 'no-store' })
    if (!response.ok) return
    const release = (await response.json())?.release ?? null
    if (!release) return
    const downloads = release.downloads || {}
    setDownload('dlWindows', downloads.windows)
    setDownload('dlMac', downloads.mac)
    setDownload('dlLinux', downloads.linux)
  } catch {
    // Страница приглашения остаётся рабочей без блока скачивания.
  }
}

init()
refreshDownloads()
