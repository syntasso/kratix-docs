const fs = require('node:fs')
const path = require('node:path')

module.exports = function config(product) {
  const ske = product === 'ske'
  const dir = path.join(__dirname, product)
  const versioned = ske && fs.existsSync(path.join(dir, 'versions.json'))
  const title = ske ? 'Syntasso Kratix Enterprise' : 'Kratix'
  const otherSite = process.env.NODE_ENV === 'development'
    ? 'http://127.0.0.1:' + (ske ? '3100' : '3101')
    : 'https://' + (ske ? 'kratix' : 'ske') + '-docs.catstage.dev'
  return {
    title,
    staticDirectories: ['../static'],
    favicon: 'img/favicon.ico',
    url: 'https://' + product + '-docs.catstage.dev',
    baseUrl: '/',
    trailingSlash: true,
    onBrokenLinks: 'throw',
    onBrokenAnchors: 'throw',
    markdown: {hooks: {onBrokenMarkdownLinks: 'throw'}},
    customFields: {product},
    plugins: [[require.resolve('./export/plugin.cjs'), {product}]],
    presets: [['classic', {
      blog: false, pages: false, sitemap: false,
      docs: {
        routeBasePath: '/',
        editUrl({version, docPath, versionDocsDirPath}) {
          const scope = fs.existsSync(path.join(__dirname, 'shared/pages', docPath)) ? 'shared' : product
          const folder = version === 'current' ? scope + '/pages' : product + '/' + versionDocsDirPath
          return 'https://github.com/syntasso/kratix-docs/edit/main/sites/' + folder + '/' + docPath
        },
        sidebarPath: path.join(dir, 'sidebars.js'),
        ...(versioned && {versions: {current: {label: 'Next', path: 'next', banner: 'unreleased'}}}),
      },
      theme: {customCss: path.join(__dirname, 'preview.css')},
    }]],
    themeConfig: {
      metadata: [{name: 'robots', content: 'noindex, nofollow'}],
      announcementBar: {
        id: 'preview', content: 'Work in progress · <a href="https://docs.kratix.io/">Read the published documentation</a>',
        isCloseable: false, backgroundColor: '#241c41', textColor: '#fff',
      },
      navbar: {
        title: ske ? 'Enterprise' : '',
        logo: {
          alt: 'Kratix',
          src: 'img/kratix-purple-io.svg',
          srcDark: 'img/kratix-white-io.svg',
        },
        items: [
          {type: 'docSidebar', sidebarId: 'docs', label: 'Docs'},
          ...(ske ? [] : [
            {href: 'https://docs.kratix.io/workshop/intro', label: 'Workshops'},
          ]),
          {href: 'https://docs.kratix.io/marketplace', label: 'Marketplace'},
          {href: 'https://docs.kratix.io/blog', label: 'Blog'},
          ...(versioned ? [{type: 'docsVersionDropdown', position: 'right'}] : []),
          {href: otherSite, label: ske ? 'Open-source Kratix docs' : 'Enterprise', position: 'right', target: '_self'},
          {href: 'https://github.com/syntasso/kratix', label: 'syntasso/kratix', position: 'right'},
        ],
      },
    },
  }
}
