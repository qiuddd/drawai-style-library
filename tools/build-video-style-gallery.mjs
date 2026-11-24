import { readFile, stat, writeFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { videoCaseEntries, videoCaseLinks, videoCaseSources } from '../src/motion/cases/index.js'

const workspace = fileURLToPath(new URL('../../', import.meta.url))
const output = resolve(process.argv[2] || resolve(workspace, '视频风格库总览.html'))
const mg15 = 'drawai-lab-data/packs/mg15/preview/thumbs/'
const builtInMedia = new URL('../showcase/media/', import.meta.url)
const sampleRoot = '风格库验收/外部案例首批/'
const lighterRoot = '风格库验收/05-cel-boil-火机点燃/'
const overlayCoverRoot = new URL('video-style-gallery-assets/overlay/', import.meta.url)
const localProofs = {
  'lemo-hologram-hud': [sampleRoot + 'KITE-t02.95.png', sampleRoot + 'HUD-无人机-3秒.mp4'],
  'explainer-continuous-world': [sampleRoot + '连续空间-字幕验收.jpg', sampleRoot + '连续空间-6秒.mp4'],
}
const caseCategories = {
  'explainer-continuous-world': '解说与演示',
  'lemo-hologram-hud': '数据与界面',
  'overlay-subtitle-to-cards': '口播与叠层',
  'awesome-lava-lamp': '光效与材质',
  'awesome-kinetic-text': '图形与排版',
  'awesome-pixel-voiceover': '像素与游戏',
}

async function localAsset(path, embed = false) {
  const file = resolve(workspace, path)
  try {
    if (!embed) return (await stat(file)).isFile() ? pathToFileURL(file).href : undefined
    const bytes = await readFile(file)
    const type = { '.png': 'png', '.webp': 'webp' }[extname(file)] || 'jpeg'
    return 'data:image/' + type + ';base64,' + bytes.toString('base64')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    return undefined
  }
}

const hostStyleCatalog = JSON.parse(await readFile(new URL('../src/motion/mgstyles/catalog.json', import.meta.url), 'utf8'))
const nativeCategories = {
  '01-flat-vector': '图形与排版', '02-line-art': '解说与演示', '03-isometric': '3D 与微缩',
  '05-cel-boil': '绘画与手作', '06-collage': '绘画与手作', '07-liquid': '光效与材质',
  '08-morph': '图形与排版', '09-bauhaus': '图形与排版', '10-synthwave': '光效与材质',
  '12-aurora-glass': '光效与材质', '18-hanazi': '图形与排版', '19-paperclip': '解说与演示',
  '20-pixel': '像素与游戏', '22-hud': '数据与界面', '23-ink-wash': '绘画与手作',
}
const builtIn = await Promise.all(hostStyleCatalog.styles.map(async (style) => ({
  slug: style.slug, source: 'drawai', name: style.name, en: style.en, status: 'builtin',
  category: nativeCategories[style.slug] || '图形与排版', tags: style.tags,
  description: style.oneLiner, engine: style.engine,
  thumb: await localAsset(mg15 + style.slug + '.jpg', true)
    || await localAsset(fileURLToPath(new URL(style.slug + '.jpg', builtInMedia)), true),
  video: await localAsset(fileURLToPath(new URL(style.slug + '.mp4', builtInMedia))),
  preview: 'https://fourzkw.github.io/dsh-drawai/styles/',
  command: { action: 'read', slug: style.slug },
})))

const local = [
  {
    slug: 'local-lighter', source: 'local', status: 'local-demo', name: '火机点燃',
    description: '逐帧手绘。翻盖、拨轮、火星与稳定火焰。',
    engine: 'Canvas 2D', category: '绘画与手作', tags: ['火机', '火柴', '赛璐珞', '逐帧'],
    thumb: await localAsset(lighterRoot + '点火样片封面.jpg', true),
    video: await localAsset(lighterRoot + '火机点燃-3秒.mp4'),
    command: { action: 'read', slug: '05-cel-boil' },
  },
  {
    slug: 'local-pencil-book', source: 'local', status: 'local-demo', name: '彩铅绘本',
    description: '连续纸世界、三遍铅笔描边和分层纸纹。',
    engine: 'Remotion / Canvas 2D', category: '绘画与手作', tags: ['彩铅', '手账', '拼豆'],
    thumb: await localAsset('drawai-lab-data/packs/pencil-book/preview/frame-0470.png', true),
    video: await localAsset('drawai-lab-data/packs/pencil-book/preview/pilot.mp4'),
  },
].filter(item => item.video || item.thumb)

const external = await Promise.all(videoCaseEntries.map(async (item) => {
  const [cover, video] = localProofs[item.slug] || []
  const { links, files, vendor, directory, recipe, parameters, ...metadata } = item
  const isOverlay = item.source === 'overlay-studio'
  const overlayCover = isOverlay
    ? await localAsset(fileURLToPath(new URL(item.slug.slice('overlay-'.length) + '.webp', overlayCoverRoot)), true)
    : undefined
  const localCover = cover ? await localAsset(cover, true) : undefined
  const upstreamVideo = item.source === 'lemo-opuscar' && item.preview
    ? 'https://lemomo-ai.github.io/lemo-opuscar-films/' + item.slug.slice('lemo-'.length) + '.mp4'
    : undefined
  return {
    ...metadata, category: caseCategories[item.slug] || item.category, links: videoCaseLinks(item),
    thumb: localCover || overlayCover || item.thumb,
    video: video ? await localAsset(video) : undefined,
    upstreamVideo,
    previewCredit: overlayCover ? '用 Overlay Studio 原组件渲染的示例截图。' : undefined,
    command: { action: 'case', slug: item.slug },
  }
}))
const sources = {
  drawai: { name: 'DrawAI 内置', license: '各风格按原项目许可' },
  local: { name: '本地样片', license: '工作区中的创作与样片' },
  'lemo-opuscar': { ...videoCaseSources['lemo-opuscar'], name: 'Lemo-Opuscar' },
  'motion-explainer': { ...videoCaseSources['motion-explainer'], name: 'motion-explainer' },
  'overlay-studio': { ...videoCaseSources['overlay-studio'], name: 'Overlay Studio' },
  'awesome-opus5-5-videos': { ...videoCaseSources['awesome-opus5-5-videos'], name: 'Awesome Opus 5.5' },
}
const prepared = new Set(['content-swap', 'rendered'])
const items = [...local, ...external.filter(item => prepared.has(item.status)), ...builtIn,
  ...external.filter(item => !prepared.has(item.status))]
const payload = JSON.stringify({ sources, items }).replace(/</g, '\\u003c')
const template = await readFile(new URL('video-style-gallery.template.html', import.meta.url), 'utf8')
await writeFile(output, template.replace('<!-- DRAWAI_GALLERY_DATA -->', () => payload))
console.log('已生成 ' + output + '（' + items.length + ' 项）')
