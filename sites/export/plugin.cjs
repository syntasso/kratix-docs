const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const tar = require('tar')
const {createDocument} = require('@mixmark-io/domino')
const {filename, jsonSchema, fieldSummary} = require('./schemas.cjs')
const {scope, markdown} = require('./markdown.cjs')

function write(dir, file, content) {
  const dest = path.join(dir, file)
  fs.mkdirSync(path.dirname(dest), {recursive: true})
  fs.writeFileSync(dest, content)
}

function schemaDirectory(name, catalog) {
  const doc = createDocument(`<!doctype html><html lang="en-GB"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <style>
      :root {color-scheme: light dark}
      body {max-width: 56rem; margin: 2rem auto; padding: 0 1rem; font: 1rem/1.6 system-ui}
      a {color: light-dark(#5836bb, #c5b5ff)}
      ul {list-style: none; padding: 0}
      li {display: flex; flex-wrap: wrap; align-items: baseline; gap: .25rem 1rem;
          border-top: 1px solid #8886; padding: .75rem 0}
      code {margin-right: auto; font-size: .875rem}
    </style></head><body><main>
    <a href="../">Documentation</a>
    <h1>JSON schemas</h1><p></p>
    <a href="index.json">Machine-readable catalogue and release sources</a>
    <ul></ul></main></body></html>`)
  doc.title = 'JSON schemas | ' + name
  doc.querySelector('p').textContent = name
  const list = doc.querySelector('ul')
  for (const {kind, apiVersion, file} of catalog) {
    const row = doc.createElement('li')
    row.innerHTML = '<strong></strong><code></code><a>JSON</a><a>Markdown</a>'
    row.children[0].textContent = kind
    row.children[1].textContent = apiVersion
    row.children[2].setAttribute('href', file)
    row.children[3].setAttribute('href', file.replace(/\.json$/, '.md'))
    list.appendChild(row)
  }
  return '<!doctype html>\n' + doc.documentElement.outerHTML
}

function renderVersion({outDir, origin, product, version, offline}) {
  const {versionName, contentPath} = version
  const base = version.path.replace(/\/$/, '') + '/'
  const root = path.join(outDir, base)
  const name = scope(product, versionName)
  const pages = version.docs.filter(d => !d.unlisted && !d.frontMatter.previewOutline)
    .map(doc => {
      const route = doc.permalink.replace(/\/$/, '') + '/'
      if (!route.startsWith(base)) throw Error('Unexpected version path: ' + route)
      const file = (route.slice(base.length).replace(/\/$/, '') || 'index') + '.md'
      return {doc, route, file}
    }).sort((a, b) => a.file.localeCompare(b.file))
  const byRoute = new Map(pages.map(p => [p.route, p.file]))
  for (const page of pages) {
    const {doc, route, file} = page
    const html = fs.readFileSync(path.join(outDir, route, 'index.html'), 'utf8')
    const article = createDocument(html).querySelector('article .markdown')
    if (!article) throw Error('Missing article at ' + route)
    const context = {title: doc.title, product, version: versionName, url: origin + route}
    page.text = markdown(article, context)
    write(root, file, page.text)

    // Offline links stay inside this release. The source citation always goes to the website.
    function localLink(target, from) {
      if (target.origin !== origin) return target.href
      let ref = byRoute.get(target.pathname.replace(/\/$/, '') + '/')
      if (!ref && /^\/(assets|img)\//.test(target.pathname)) {
        ref = decodeURIComponent(target.pathname.slice(1))
        if (ref.split('/').includes('..')) throw Error('Invalid asset path: ' + ref)
        write(offline, ref, fs.readFileSync(path.join(outDir, ref)))
      }
      return ref ? encodeURI(path.posix.relative(from, ref)) + target.search + target.hash : target.href
    }
    const relativeTo = dir => markdown(article, {...context, link: target => localLink(target, dir)})
    write(offline, file, relativeTo(path.posix.dirname(file)))
    page.combined = relativeTo('.')
    if (file.startsWith('reference/')) page.reference = relativeTo('reference')
  }

  const schemas = JSON.parse(fs.readFileSync(path.join(contentPath, '_crds.json'), 'utf8'))
  const catalog = schemas.map(entry => {
    const {kind, apiVersion, url, sha256} = entry
    const file = 'schemas/' + filename(entry)
    const json = JSON.stringify(jsonSchema(entry), null, 2) + '\n'
    for (const dir of [root, offline]) {
      write(dir, file, json)
      const schemaLink = dir === root ? base + file : filename(entry)
      write(dir, file.replace(/\.json$/, '.md'), fieldSummary(entry, name, schemaLink))
    }
    return {kind, apiVersion, source: url, sha256, file: filename(entry)}
  })
  write(root, 'schemas/index.html', schemaDirectory(name, catalog))
  for (const dir of [root, offline]) {
    write(dir, 'schemas/index.json', JSON.stringify(catalog, null, 2) + '\n')
    for (const folder of ['', 'reference/']) {
      const prefix = dir === root ? base : folder ? '../' : ''
      const selected = pages.filter(p => p.file.startsWith(folder))
      const intro = '# ' + name + (folder ? ' reference' : '') +
        '\n\n> This index contains completed pages and field summaries for served API versions.'
      const api = ['## Released API schemas', '',
        '[Schema catalogue and release sources](' + prefix + 'schemas/index.json)',
        '', ...catalog.map(c => '- [' + c.kind + ' (' + c.apiVersion + ')](' +
          prefix + 'schemas/' + c.file.replace(/\.json$/, '.md') + ')')]
      const links = selected.map(p => '- [' + p.doc.title + '](' + prefix + p.file + ')')
      const topics = links.length ? ['## Documentation', '', ...links, ''] : []
      const full = '[Combined text](' + prefix + folder + 'llms-full.txt)'
      write(dir, folder + 'llms.txt', [intro, '', full, '', ...topics, ...api, ''].join('\n'))
      const articles = selected.map(p => dir === root ? p.text : folder ? p.reference : p.combined)
      const fields = schemas.map(entry => fieldSummary(entry, name, prefix + 'schemas/' + filename(entry)))
      write(dir, folder + 'llms-full.txt', [intro, ...articles, ...fields].join('\n\n'))
    }
  }
  tar.create({cwd: offline, file: path.join(root, 'docs.tar.gz'), gzip: true, portable: true,
    sync: true, noMtime: true}, fs.readdirSync(offline).sort())
}

module.exports = function exportsPlugin(context, {product}) {
  return {
    name: 'kratix-docs-exports',
    postBuild({outDir, plugins, siteConfig}) {
      const docs = plugins.find(p => p.name === 'docusaurus-plugin-content-docs')
      for (const version of docs.content.loadedVersions) {
        const offline = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-offline-'))
        try {
          renderVersion({outDir, origin: siteConfig.url, product, version, offline})
        } finally {
          fs.rmSync(offline, {recursive: true, force: true})
        }
      }
    },
  }
}
