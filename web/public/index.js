window.addEventListener('pointermove', (event) => {
  document.documentElement.style.setProperty('--mx', `${event.clientX}px`)
  document.documentElement.style.setProperty('--my', `${event.clientY}px`)
})

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('in')
      revealObserver.unobserve(entry.target)
    })
  },
  { threshold: 0.12 }
)
document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element))

const counterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      const element = entry.target
      const target = Number(element.dataset.to)
      let value = 0
      const step = () => {
        value += Math.max(1, Math.ceil(target / 20))
        if (value >= target) element.textContent = String(target)
        else {
          element.textContent = String(value)
          requestAnimationFrame(step)
        }
      }
      step()
      counterObserver.unobserve(element)
    })
  },
  { threshold: 0.6 }
)
document.querySelectorAll('.count').forEach((element) => counterObserver.observe(element))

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

async function refreshVersion() {
  let release = null
  try {
    const response = await fetch('/api/releases/latest', { cache: 'no-store' })
    if (!response.ok) return
    release = (await response.json())?.release ?? null
  } catch {
    return
  }

  const banner = document.getElementById('versionBanner')
  const heroBadge = document.getElementById('heroBadge')
  const heroDownload = document.getElementById('heroDownload')
  if (!release) {
    banner?.classList.add('hidden')
    return
  }

  const downloads = release.downloads || {}
  const versionNumber = document.getElementById('versionNumber')
  const notes = document.getElementById('versionNotes')
  if (versionNumber) versionNumber.textContent = `v${release.version}`
  if (notes) {
    if (release.notes) {
      notes.textContent = `— ${release.notes}`
      notes.classList.remove('hidden')
    } else {
      notes.classList.add('hidden')
    }
  }
  banner?.classList.remove('hidden')
  if (heroBadge) heroBadge.textContent = `Версия ${release.version} · Windows · macOS · Linux`
  const primary = downloads.windows || downloads.mac || downloads.linux
  if (heroDownload && primary) heroDownload.href = primary
  setDownload('dlWindows', downloads.windows)
  setDownload('dlMac', downloads.mac)
  setDownload('dlLinux', downloads.linux)
  const hint = document.getElementById('dlHint')
  if (hint) hint.textContent = `Версия ${release.version} · обновляется автоматически`
}

refreshVersion()
setInterval(refreshVersion, 60_000)
