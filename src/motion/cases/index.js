import { readFileSync } from 'node:fs'

function readJson(file) {
  return JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
}

const catalog = readJson('catalog.json')
const upstreamEntries = new Map(readJson('discovery.json').map((entry) => [entry.slug, entry]))
export const videoCaseSources = catalog.sources

const curated = catalog.cases.map((entry) => {
  const extra = upstreamEntries.get(entry.slug)
  if (!extra) return entry
  upstreamEntries.delete(entry.slug)
  return {
    ...extra, ...entry,
    tags: [...new Set([...entry.tags, ...extra.tags])],
    links: { ...extra.links, ...entry.links },
  }
})
export const videoCaseEntries = [...curated, ...upstreamEntries.values()]

export function videoCaseProvenance(item) {
  const { repo, commit, license } = videoCaseSources[item.source]
  return { repo, commit, license, licenseUrl: repo + '/blob/' + commit + '/LICENSE' }
}

export function videoCaseLinks(item) {
  const { repo, commit } = videoCaseSources[item.source]
  const prefix = repo + '/blob/' + commit + '/'
  const links = Object.fromEntries(Object.entries(item.links).map(([key, path]) => [key, prefix + path]))
  if (item.directory) links.sourceDirectory = repo + '/tree/' + commit + '/' + item.directory
  return links
}
