import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = new URL('../src/motion/cases/', import.meta.url)
const { sources } = JSON.parse(await readFile(new URL('catalog.json', root), 'utf8'))
const cache = process.env.DRAWAI_CASE_SOURCE_CACHE

async function upstream(source, path, cacheName) {
  const destination = cache && join(cache, cacheName)
  if (destination) {
    try { return await readFile(destination, 'utf8') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  const { repo, commit } = sources[source]
  const url = repo.replace('github.com', 'raw.githubusercontent.com') + '/' + commit + '/' + path
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(response.status + ' ' + url)
  const content = await response.text()
  if (destination) {
    await mkdir(dirname(destination), { recursive: true })
    await writeFile(destination, content)
  }
  return content
}

const sourceIds = {
  lemo: 'lemo-opuscar',
  awesome: 'awesome-opus5-5-videos',
  overlay: 'overlay-studio',
}
const overlayPrefix = 'motion-playground/src/effects/'
const [lemoText, awesomeText, overlayRegistry] = await Promise.all([
  upstream(sourceIds.lemo, 'styleboard/catalog.json', 'lemo.json'),
  upstream(sourceIds.awesome, 'data/videos.json', 'awesome.json'),
  upstream(sourceIds.overlay, overlayPrefix + 'registry.ts', 'overlay-registry.ts'),
])

const lemoTopics = {
  绘画插画: '绘画与手作', 传统工艺: '绘画与手作', 印刷版画: '绘画与手作',
  平面排版: '图形与排版', 剪辑纪实: '纪实与剪辑', 胶片录像: '纪实与剪辑',
  速写板书: '解说与演示', 线稿图解: '解说与演示', 卡通动画: '动画与叙事',
  电子游戏: '像素与游戏', 屏幕界面: '数据与界面', 仪器实证: '数据与界面',
  数据地图: '数据与界面', 发光线条: '光效与材质', 立体微缩: '3D 与微缩',
}
const lemo = JSON.parse(lemoText).map(({ slug, en, cn, cat, cat_en, film_cn, uses, dur }) => ({
  slug: 'lemo-' + slug, source: sourceIds.lemo, name: cn || en, en,
  author: 'Lemomo (LemoLab)', status: 'upstream-source',
  category: lemoTopics[cat], subcategory: cat, tags: [cat, cat_en, ...(uses || [])],
  description: film_cn ? '作者样片《' + film_cn + '》' : undefined,
  durationSeconds: Number.isFinite(dur) ? dur : undefined,
  engine: '见原风格说明的 Engine 小节',
  preview: 'https://lemomo-ai.github.io/lemo-opuscar/styles/' + slug + '/',
  thumb: 'https://lemomo-ai.github.io/lemo-opuscar/media/films/' + slug + '/still-0-640.webp',
  directory: 'styles/' + slug + '/demo',
  links: {
    upstreamStylePrompt: 'styles/' + slug + '/STYLE.md',
    upstreamDemo: 'styles/' + slug + '/DEMO.md',
    credits: 'styles/' + slug + '/demo/CREDITS',
  },
}))

const awesomeAliases = {
  'juancarlos17626-382690': 'awesome-lava-lamp',
  'incognitoprince-849212': 'awesome-kinetic-text',
  'twoclipping-041659': 'awesome-pixel-voiceover',
}
const awesomeTopics = {
  motion: '图形与排版', explainer: '解说与演示', '3d': '3D 与微缩', interactive: '像素与游戏',
}
const awesomeTypes = { motion: '动效', explainer: '解说', '3d': '三维场景', interactive: '互动动画' }
const topics = [
  [/product launch|product promo|brand reveal|launch video/i, '产品发布'],
  [/logo reveal|logo intro|logo animation/i, '标志动效'],
  [/kinetic typography|kinetic text/i, '动态排版'],
  [/pixel art|8.bit|16.bit/i, '像素动画'],
  [/whiteboard|chalkboard/i, '板书解说'],
  [/dashboard|\bhud\b/i, '界面动效'],
  [/\blava lamp\b|fluid simulation|metaball/i, '液态材质'],
  [/paper cut|paper craft|paper collage/i, '纸艺动画'],
  [/particle system|particle effect/i, '粒子动效'],
  [/data visualization|bar chart|line chart/i, '数据可视化'],
  [/\blighting\b|\bshader\b/i, '光影实验'],
]
const engineNames = { canvas: 'Canvas', svg: 'SVG', gsap: 'GSAP', webgl: 'WebGL', threejs: 'Three.js', glsl: 'GLSL' }
const awesome = JSON.parse(awesomeText).map((item) => {
  const { slug, author, category, tech_tags: tech, prompt = '', title, prompt_partial, has_remake } = item
  const inferredTopic = topics.find(([pattern]) => pattern.test(prompt))?.[1]
  const technologies = (tech || []).map((name) => engineNames[name] || name)
  return {
    slug: awesomeAliases[slug] || 'awesome-' + slug, source: sourceIds.awesome, author,
    name: title || ((inferredTopic || awesomeTypes[category] || '创作案例') + ' · @' + author),
    category: awesomeTopics[category], subcategory: awesomeTypes[category],
    tags: [...technologies, ...(inferredTopic ? [inferredTopic] : [])],
    status: 'reference', engine: technologies.join(' · ') || '上游条目未标注',
    original: item.post_url, preview: item.skillry_url || item.post_url,
    thumb: item.poster_url, promptPartial: Boolean(prompt_partial), hasRemake: Boolean(has_remake),
    links: { upstreamPrompt: 'prompts/' + slug + '.md' },
  }
})

const overlayPaths = Object.fromEntries([...overlayRegistry.matchAll(/import \{ (\w+Def) \} from "\.\/([^"]+)"/g)]
  .map(([, key, path]) => [key, path + '.tsx']))
const overlayGroups = [...overlayRegistry.matchAll(/title: "([^"]+)",\s*effects: \[([^\]]+)\]/g)]
const overlay = []
for (const [, group, names] of overlayGroups) {
  const cards = await Promise.all(names.split(/,\s*/).map(async (name) => {
    const path = overlayPaths[name]
    if (!path) throw new Error('Overlay Studio 缺少动效源码路径：' + name)
    const text = await upstream(sourceIds.overlay, overlayPrefix + path, 'overlay/' + path)
    const def = text.slice(text.lastIndexOf('export const ' + name))
    const id = def.match(/^\s+id:\s*"([^"]+)"/m)?.[1]
    const title = def.match(/^\s+description:\s*"([^"\n]+)/m)?.[1]?.split(' · ')[0]
    if (!id || !title) throw new Error('无法读取 Overlay Studio 动效元数据：' + path)
    return {
      slug: 'overlay-' + id, source: sourceIds.overlay, author: 'jeszhou（一页枝鸥）',
      name: title, en: name.replace(/Def$/, ''), status: 'reference',
      category: '口播与叠层', subcategory: group,
      tags: [group, '透明叠层', '口播', id],
      engine: 'Overlay Studio 浏览器动效卡',
      preview: 'https://github.com/jeszhou/overlay-studio#readme',
      links: {
        cardSource: overlayPrefix + path,
        upstreamPrompt: '.agents/skills/overlay-fx-generator/SKILL.md',
      },
    }
  }))
  overlay.push(...cards)
}

const cases = [...lemo, ...overlay, ...awesome]
if (!lemo.length || !awesome.length || !overlay.length || new Set(cases.map((item) => item.slug)).size !== cases.length) {
  throw new Error('收录来源为空或存在重复案例 ID')
}
await writeFile(new URL('discovery.json', root), '[\n  ' + cases.map((item) => JSON.stringify(item)).join(',\n  ') + '\n]\n')
console.log('已更新 ' + fileURLToPath(new URL('discovery.json', root)))
console.log('Lemo-Opuscar ' + lemo.length + ' · Overlay Studio ' + overlay.length + ' · Awesome Opus ' + awesome.length)
