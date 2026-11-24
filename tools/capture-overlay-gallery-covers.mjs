import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = process.argv[2]
if (!project) throw new Error('需要提供已启动的 Overlay Studio motion-playground 目录')
const origin = new URL(process.argv[3] || 'http://127.0.0.1:5199/')
const selected = process.argv.slice(4)
if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1') {
  throw new Error('请使用运行在 127.0.0.1 的 Overlay Studio')
}
const require = createRequire(resolve(project, 'package.json'))
const puppeteer = require('puppeteer')
const output = fileURLToPath(new URL('video-style-gallery-assets/overlay/', import.meta.url))
const demo = JSON.parse(await readFile(join(project, 'public/demo/demo-overlay.json'), 'utf8'))
const browser = await puppeteer.launch({
  executablePath: process.env.DRAWAI_CHROME_PATH || undefined,
  headless: true,
  args: ['--disable-gpu', '--force-color-profile=srgb'],
})

function exportUrl(doc) {
  const url = new URL(origin)
  url.searchParams.set('export', '1')
  url.searchParams.set('doc', JSON.stringify(doc))
  return url.href
}

async function makeCover(page, name, doc, seconds) {
  await page.goto(exportUrl(doc), { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => typeof window.__setExportT === 'function', { timeout: 30000 })
  await page.evaluate(async (time) => {
    window.__DIRECT_FRAME = true
    window.__startExport()
    window.__setExportT(0)
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    window.__setExportT(time)
  }, seconds)
  await page.waitForFunction(() => document.querySelector('.stage.is-export')?.dataset.exportEmpty === 'false')
  await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    for (const animation of document.getAnimations()) {
      if (!animation.effect) continue
      const { endTime } = animation.effect.getComputedTiming()
      if (endTime !== Infinity && endTime > 0) {
        animation.pause()
        animation.currentTime = Math.max(0, endTime - 1)
      }
    }
  })
  const png = await page.screenshot({ type: 'png', omitBackground: true, encoding: 'base64' })
  const webp = await page.evaluate(async (raw, cropChapter) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + raw
    await image.decode()
    const frame = document.createElement('canvas')
    frame.width = image.width
    frame.height = image.height
    const ctx = frame.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = ctx.getImageData(0, 0, frame.width, frame.height).data
    // Chapter Bar spans the entire stage. Use a closer crop of the upper row for a legible cover.
    const scanWidth = cropChapter ? Math.round(frame.width * .58) : frame.width
    const scanHeight = cropChapter ? Math.round(frame.height * .28) : frame.height
    let left = frame.width, top = frame.height, right = 0, bottom = 0, count = 0
    for (let y = 0; y < scanHeight; y++) {
      for (let x = 0; x < scanWidth; x++) {
        if (pixels[(y * frame.width + x) * 4 + 3] < 44) continue
        left = Math.min(left, x); right = Math.max(right, x)
        top = Math.min(top, y); bottom = Math.max(bottom, y)
        count++
      }
    }
    if (count < 100) return null
    const margin = 10
    left = Math.max(0, left - margin); top = Math.max(0, top - margin)
    right = Math.min(frame.width, right + margin); bottom = Math.min(frame.height, bottom + margin)
    const width = right - left, height = bottom - top
    const cover = document.createElement('canvas')
    cover.width = 640
    cover.height = 360
    const target = cover.getContext('2d')
    const backdrop = target.createRadialGradient(300, 120, 25, 260, 180, 480)
    backdrop.addColorStop(0, '#27405a')
    backdrop.addColorStop(1, '#121b2b')
    target.fillStyle = backdrop
    target.fillRect(0, 0, cover.width, cover.height)
    target.strokeStyle = '#b6c9dc18'
    target.lineWidth = 1
    for (let x = 20; x < cover.width; x += 30) {
      target.beginPath(); target.moveTo(x, 0); target.lineTo(x, cover.height); target.stroke()
    }
    for (let y = 15; y < cover.height; y += 30) {
      target.beginPath(); target.moveTo(0, y); target.lineTo(cover.width, y); target.stroke()
    }
    const scale = Math.min(574 / width, 305 / height)
    const w = width * scale, h = height * scale
    target.drawImage(frame, left, top, width, height, (cover.width - w) / 2, (cover.height - h) / 2, w, h)
    return cover.toDataURL('image/webp', 0.88).split(',')[1]
  }, png, name === 'chapter-bar')
  if (!webp) throw new Error(name + ' 没有绘制可用像素')
  await writeFile(join(output, name + '.webp'), Buffer.from(webp, 'base64'))
}

try {
  await mkdir(output, { recursive: true })
  const inspect = await browser.newPage()
  await inspect.goto(new URL('favicon.svg', origin).href, { waitUntil: 'domcontentloaded' })
  const effects = await inspect.evaluate(async () => {
    // The static bootstrap document has no Vite HTML preamble.
    const { default: refresh } = await import('/@react-refresh')
    refresh.injectIntoGlobalHook(window)
    window.$RefreshReg$ = () => {}
    window.$RefreshSig$ = () => type => type
    window.__vite_plugin_react_preamble_installed__ = true
    const { EFFECTS } = await import('/src/effects/registry.ts')
    return EFFECTS.map(({ id, defaults }) => ({ id, defaults }))
  })
  await inspect.close()
  const cards = effects.map(({ id, defaults }) => {
    const example = demo.cards.find(card => card.kind === id)
    return {
      name: id,
      seconds: id === 'caption-track' ? 1 : 2.6,
      doc: { version: 1, theme: 'dark', cards: [{
        id: 'gallery', kind: id, start: 0, end: 14, params: { ...defaults, ...example?.params },
      }] },
    }
  })
  cards.push({ name: 'subtitle-to-cards', doc: { ...demo, breath: false }, seconds: 6.9 })
  const queue = selected.length ? cards.filter(card => selected.includes(card.name)) : cards
  if (selected.some(name => !queue.some(card => card.name === name))) throw new Error('选中了未知动效卡')
  const workers = Array.from({ length: Math.min(4, queue.length) }, (_, index) => queue.filter((_, i) => i % 4 === index))
  const results = await Promise.allSettled(workers.map(async (group) => {
    const page = await browser.newPage()
    try {
      await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: .67 })
      const failures = []
      for (const { name, doc, seconds } of group) {
        try {
          await makeCover(page, name, doc, seconds)
          console.log(name)
        } catch (error) {
          failures.push(name + ' · ' + error.message)
        }
      }
      if (failures.length) throw new Error(failures.join('\n'))
    } finally {
      await page.close()
    }
  }))
  const errors = results.filter(result => result.status === 'rejected').map(result => result.reason.message)
  if (errors.length) throw new Error(errors.join('\n'))
} finally {
  await browser.close()
}
