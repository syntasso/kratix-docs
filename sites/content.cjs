const fs = require('node:fs')
const path = require('node:path')
const yaml = require('js-yaml')

const products = ['kratix', 'ske']
const todo = /^<!-- TODO -->\r?$/m

function readPages() {
  const pages = []
  for (const scope of ['shared', ...products]) {
    const dir = path.join(__dirname, scope, 'pages')
    for (const file of fs.readdirSync(dir, {recursive: true}).sort()) {
      if (!/\.mdx?$/.test(file) || /(^|\/)_/.test(file)) continue
      const source = scope + '/pages/' + file
      const text = fs.readFileSync(path.join(dir, file), 'utf8')
      const header = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
      if (!header) throw Error('Missing front matter in ' + source)
      const {title, sources} = yaml.load(header[1])
      if (!title || !Array.isArray(sources) || !sources.every(s => typeof s === 'string' && s.startsWith('docs/'))) {
        throw Error('Check title and sources in ' + source)
      }
      const progress = writingProgress(text.slice(header[0].length), source)
      pages.push({scope, source, id: file.replace(/\.mdx?$/, ''), title, sources, ...progress})
    }
  }
  return pages
}

function sidebar(product, pages = readPages()) {
  const ids = new Set()
  for (const page of pages) {
    if (page.scope !== product && page.scope !== 'shared') continue
    if (ids.has(page.id)) throw Error('Duplicate page in ' + product + ': ' + page.id)
    ids.add(page.id)
  }
  const navigation = JSON.parse(fs.readFileSync(path.join(__dirname, 'navigation.json')))
  function select(entries) {
    return entries.flatMap(entry => {
      if (typeof entry === 'string') {
        if (ids.delete(entry)) return [entry]
        if (!pages.some(p => p.id === entry && p.scope !== product && p.scope !== 'shared')) {
          throw Error('Unknown or repeated sidebar entry: ' + entry)
        }
        return []
      }
      const items = select(entry.items)
      if (product === 'kratix' && entry.label === 'Releases and support') return items
      return items.length ? [{type: 'category', label: entry.label, items}] : []
    })
  }
  const items = select(navigation)
  if (ids.size) throw Error('Missing from ' + product + ' navigation: ' + [...ids].join(', '))
  return {docs: items}
}

function mapSections(text, file, render) {
  const result = text.replace(/^<!-- SKE -->\r?\n([\s\S]*?)^<!-- \/SKE -->\r?$/gm,
    (_, section) => render(section))
  if (/<!--\s*\/?SKE\s*-->/i.test(result)) throw Error('Unpaired SKE markers in ' + file)
  return result
}

function writingProgress(text, file) {
  const sections = []
  const page = mapSections(text, file, section => {
    const title = section.match(/^## (.+)$/m)?.[1] || 'SKE section'
    sections.push({title, todo: todo.test(section)})
    return ''
  })
  return {todo: todo.test(page), sections}
}

function resolveSections(text, product, file) {
  const page = mapSections(text, file, section => product === 'ske'
    ? section.replace(todo, '> **Outline** · This SKE section is waiting for content.\n')
    : '')
  return page.replace(todo, '> **Outline** · This page is waiting for content.\n')
}

// Keep imports and images beside each page so docs:version copies the entire dependency tree.
function compose(product) {
  if (!products.includes(product)) throw Error('Choose kratix or ske')
  const pages = readPages()
  sidebar(product, pages)
  const outlines = new Set(pages.filter(p => p.todo ||
    (product === 'ske' && p.sections.some(section => section.todo))).map(p => p.source))
  const output = path.join(__dirname, product, 'docs')
  const written = new Set()
  for (const scope of ['shared', product]) {
    const root = path.join(__dirname, scope, 'pages')
    for (const file of fs.readdirSync(root, {recursive: true})) {
      const src = path.join(root, file)
      if (!fs.statSync(src).isFile()) continue
      if (written.has(file)) throw Error('Duplicate source: ' + file)
      written.add(file)
      const dest = path.join(output, file)
      let content = fs.readFileSync(src)
      if (/\.mdx?$/.test(file)) {
        let text = resolveSections(content.toString(), product, src)
        if (outlines.has(scope + '/pages/' + file)) {
          text = text.replace(/^---\r?\n/, '---\npreviewOutline: true\n')
        }
        content = Buffer.from(text)
      }
      if (fs.existsSync(dest) && content.equals(fs.readFileSync(dest))) continue
      fs.mkdirSync(path.dirname(dest), {recursive: true})
      fs.writeFileSync(dest, content)
    }
  }
  for (const file of fs.readdirSync(output, {recursive: true})) {
    const dest = path.join(output, file)
    if (!written.has(file) && fs.statSync(dest).isFile()) fs.unlinkSync(dest)
  }
}

module.exports = {products, readPages, sidebar, resolveSections, writingProgress, compose}
