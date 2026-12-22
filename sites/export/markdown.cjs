// Use the same rendered article for the clipboard and the static exports. MDX
// imports, conditional sections and snapshots have already been resolved.
// Webpack selects the browser ESM entry point, while Node loads CommonJS.
const turndown = require('turndown')
const Turndown = turndown.default || turndown
const {gfm} = require('turndown-plugin-gfm')

function scope(product, version) {
  const label = product === 'kratix' ? 'latest' : version === 'current' ? 'Next (unreleased)' : version
  return (product === 'kratix' ? 'Kratix' : 'SKE') + ' · ' + label
}

function markdown(article, {title, product, version, url, link = target => target.href}) {
  const body = article.cloneNode(true)
  const remove = selector => body.querySelectorAll(selector).forEach(node => node.remove())
  remove('h1, .hash-link, button, svg, script, style, .theme-code-block-highlighted-line-number')
  for (const list of body.querySelectorAll('[role="tablist"]')) {
    const panels = list.nextElementSibling?.children
    const tabs = list.querySelectorAll('[role="tab"]')
    if (!panels || tabs.length !== panels.length) throw Error('Use non-lazy tabs in ' + url)
    tabs.forEach((tab, index) => {
      const heading = body.ownerDocument.createElement('strong')
      heading.textContent = tab.textContent
      panels[index].insertBefore(heading, panels[index].firstChild)
    })
    list.remove()
  }
  for (const node of body.querySelectorAll('a[href], img[src]')) {
    const attr = node.tagName === 'IMG' ? 'src' : 'href'
    const target = new URL(node.getAttribute(attr), url)
    node.setAttribute(attr, link(target))
  }

  const converter = new Turndown({headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced'})
  converter.use(gfm)
  converter.addRule('admonitions', {
    filter: node => node.classList.contains('theme-admonition'),
    replacement: text => '\n\n' + text.trim().replace(/^/gm, '> ') + '\n\n',
  })
  converter.addRule('code', {
    filter: 'pre',
    replacement: (_, node) => {
      const language = (node.className + ' ' + node.firstElementChild?.className).match(/language-([\w+-]+)/)?.[1] || 'text'
      const lines = Array.from(node.querySelectorAll('.token-line'), line => line.textContent)
      const code = lines.length ? lines.join('\n') : node.textContent.replace(/\n$/, '')
      const fence = '`'.repeat(Math.max(3, ...Array.from(code.matchAll(/`+/g), m => m[0].length + 1)))
      return '\n\n' + fence + language + '\n' + code + '\n' + fence + '\n\n'
    },
  })
  return ['# ' + title, scope(product, version) + ' · [Source](' + url + ')', converter.turndown(body)].join('\n\n') + '\n'
}

module.exports = {markdown, scope}
