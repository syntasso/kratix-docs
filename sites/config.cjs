const fs = require('node:fs')
const path = require('node:path')

const {filename} = require('./export/schemas.cjs')

function referenceLinks(file) {
  const entries = JSON.parse(fs.readFileSync(file, 'utf8'))
  const topics = {
    'kratix-api/promise': ['Promise'],
    'kratix-api/destination': ['Destination'],
    'kratix-api/healthrecord': ['HealthRecord'],
    'kratix-api/state-stores': ['BucketStateStore', 'GitStateStore'],
    'kratix-api/work-and-workplacement': ['Work', 'WorkPlacement'],
    'ske-api/ske-operator': ['Kratix', 'SKEIntegration'],
    'ske-api/healthdefinition-and-healthsource': ['HealthDefinition', 'HealthSource'],
    'ske-api/upgradeplan-and-upgraderun': ['UpgradePlan', 'UpgradeRun'],
    'ske-api/portal-controller': ['PortalCustomization'],
  }
  return Object.fromEntries(Object.entries(topics).map(([topic, kinds]) =>
    ['reference/' + topic, entries.filter(e => kinds.includes(e.kind)).map(filename)]))
}

module.exports = function config(product) {
  const ske = product === 'ske'
  const dir = path.join(__dirname, product)
  const versioned = ske && fs.existsSync(path.join(dir, 'versions.json'))
  const schemaLinks = {current: referenceLinks(path.join(dir, 'pages/_crds.json'))}
  if (versioned) {
    for (const version of JSON.parse(fs.readFileSync(path.join(dir, 'versions.json'), 'utf8'))) {
      schemaLinks[version] = referenceLinks(path.join(dir, 'versioned_docs', 'version-' + version, '_crds.json'))
    }
  }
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
    customFields: {schemaLinks},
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
      footer: require('../footer.cjs'),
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
