const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {readPages, sidebar, resolveSections, writingProgress} = require('./content.cjs')
const {report} = require('./inventory.cjs')

const pages = readPages()
const topics = items => items.flatMap(item => typeof item === 'string' ? [item] : topics(item.items))

test('all agreed pages are reachable once per product, including Configure Kratix', () => {
  const counts = ['shared', 'kratix', 'ske'].map(s => pages.filter(p => p.scope === s).length)
  assert.deepEqual(counts, [53, 6, 49])
  for (const product of ['kratix', 'ske']) {
    const {docs} = sidebar(product)
    assert.deepEqual(docs.map(item => item.label || item), ['Start here', 'Concepts', 'Install and operate',
      'Secure and govern', 'Promises', 'Reference',
      product === 'ske' ? 'Releases and support' : 'releases-and-support/community'])
    const ids = topics(docs)
    assert.deepEqual(ids.sort(), pages.filter(p => ['shared', product].includes(p.scope)).map(p => p.id).sort())
    assert.ok(ids.includes('install-and-operate/configure-kratix'))
    assert.ok(ids.includes('promises/build/test-a-promise'))
  }
})

test('an omitted topic cannot disappear unnoticed', () => {
  assert.throws(() => sidebar('ske', [...pages, {scope: 'shared', id: 'missing'}]), /Missing from ske navigation: missing/)
})

test('conditional sections appear only on SKE', () => {
  const sections = pages.filter(p => p.scope === 'shared').map(p =>
    fs.readFileSync(path.join(__dirname, p.source), 'utf8')).filter(s => s.includes('<!-- SKE -->'))
  assert.equal(sections.length, 8)
  for (const text of sections) {
    const ske = resolveSections(text, 'ske')
    const core = resolveSections(text, 'kratix')
    assert.ok(ske.length > core.length)
    assert.doesNotMatch(ske + core, /<!-- \/?SKE -->/)
  }
  assert.throws(() => resolveSections('<!-- SKE -->\nOops', 'kratix'), /Unpaired/)
})

test('the page and its SKE addition can be finished independently', () => {
  const page = 'Shared guidance'
  const section = '<!-- SKE -->\n## Extra guidance\n<!-- TODO -->\n<!-- /SKE -->'
  const text = page + '\n' + section
  const progress = writingProgress(text)
  assert.equal(progress.todo, false)
  assert.deepEqual(progress.sections, [{title: 'Extra guidance', todo: true}])
  const other = writingProgress('<!-- TODO -->\n' + text.replace('<!-- TODO -->', 'Enterprise guidance'))
  assert.equal(other.todo, true)
  assert.equal(other.sections[0].todo, false)
  assert.doesNotMatch(resolveSections(text, 'kratix'), /Extra guidance|Outline|TODO/)
  assert.match(resolveSections(text, 'ske'), /Extra guidance/)
  assert.doesNotMatch(resolveSections(text, 'ske'), /<!-- TODO -->/)
  assert.deepEqual(writingProgress('Finished text'), {todo: false, sections: []})
})

test('inventory counts shared pages once and shows outstanding sections separately', () => {
  const p = {...pages[0], todo: false, sections: [{title: 'Extra guidance', todo: true}]}
  const result = report([p])
  assert.match(result, /1 of 2 tasks complete \(50%\)/)
  assert.match(result, /Extra guidance.*To write/)
  assert.match(result, /1 of 1 pages/)
  assert.match(result, /0 of 1 SKE sections/)
  assert.match(report([{...p, sections: []}]), /1 of 1 tasks complete \(100%\)/)
})

test('inventory flags all affected migration targets', () => {
  const p = {...pages[0], sources: ['docs/example.md']}
  const result = report([p, {...p, source: 'shared/pages/another.md'}], ['docs/example.md'])
  const warnings = result.split('| Topic')[0]
  assert.ok(warnings.includes(p.source) && warnings.includes('shared/pages/another.md'))
  assert.doesNotMatch(report([p], ['docs/unrelated.md']), /changes to review/)
})

test('the product header keeps reference topics in the sidebar and versions exclusive to SKE', () => {
  const config = require('./config.cjs')
  for (const product of ['kratix', 'ske']) {
    const {logo, items} = config(product).themeConfig.navbar
    for (const asset of [logo.src, logo.srcDark]) {
      assert.ok(fs.existsSync(path.join(__dirname, 'static', asset)))
    }
    const labels = items.filter(item => item.label).map(item => item.label)
    assert.deepEqual(labels, product === 'kratix'
      ? ['Docs', 'Workshops', 'Marketplace', 'Blog', 'Enterprise', 'syntasso/kratix']
      : ['Docs', 'Marketplace', 'Blog', 'Open-source Kratix docs', 'syntasso/kratix'])
    assert.deepEqual(items[0], {type: 'docSidebar', sidebarId: 'docs', label: 'Docs'})
    assert.equal(items.at(-1).href, 'https://github.com/syntasso/kratix')
    for (const label of ['Marketplace', 'Blog']) {
      assert.equal(items.find(item => item.label === label).href, 'https://docs.kratix.io/' + label.toLowerCase())
    }
    if (product === 'kratix') {
      assert.ok(!items.some(item => item.type === 'docsVersionDropdown'))
      assert.ok(!topics(sidebar(product).docs).some(id => id.endsWith('-release-notes')))
    }
  }
})
