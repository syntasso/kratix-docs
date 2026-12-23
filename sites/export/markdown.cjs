const Turndown = require('turndown')
const {gfm} = require('turndown-plugin-gfm')

function scope(product, version) {
  const label = product === 'kratix' ? 'latest' : version === 'current' ? 'Next (unreleased)' : version
  return (product === 'kratix' ? 'Kratix' : 'SKE') + ' · ' + label
}

// Static HTML has no computed styles. Match explicit hiding, including on
// ancestors of a tab label, before extracting any text or links.
function hiddenByStyle(element) {
  const style = element.style
  return style.display.toLowerCase() === 'none'
    || ['hidden', 'collapse'].includes(style.visibility.toLowerCase())
    || style.getPropertyValue('content-visibility').toLowerCase() === 'hidden'
    || (style.opacity !== '' && Number(style.opacity) === 0)
}

function markdown(article, {title, product, version, url, link = target => target.href}) {
  const body = article.cloneNode(true)
  const remove = selector => body.querySelectorAll(selector).forEach(node => node.remove())
  remove('h1, .hash-link, button, svg, script, style, template, noscript, .theme-code-block-highlighted-line-number')
  remove('[aria-hidden="true"], [hidden]:not([role="tabpanel"])')
  for (const element of body.querySelectorAll('[style]')) {
    if (hiddenByStyle(element)) element.remove()
  }

  // Docusaurus hides inactive panels with the hidden attribute. Only keep
  // panels paired with a tab a reader can actually select.
  for (const list of body.querySelectorAll('[role="tablist"]')) {
    const panels = Array.from(list.nextElementSibling?.children || [])
    const tabs = list.querySelectorAll('[role="tab"]')
    if (tabs.length !== panels.length || panels.some(p => p.getAttribute('role') !== 'tabpanel')) {
      throw Error('Use non-lazy tabs in ' + url)
    }
    tabs.forEach((tab, index) => {
      const panel = panels[index]
      panel.removeAttribute('hidden')
      const heading = body.ownerDocument.createElement('strong')
      heading.textContent = tab.textContent
      panel.insertBefore(heading, panel.firstChild)
    })
    list.remove()
  }
  remove('[hidden]')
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
