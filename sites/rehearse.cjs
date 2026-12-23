// Exercise snapshots in an isolated copy. Never edit a contributor's working pages or snapshots.
const assert = require('node:assert/strict')
const tar = require('tar')
const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-rehearsal-'))
const copy = path.join(temp, 'sites')
const topic = 'promises/build/test-a-promise'
const source = path.join(copy, 'shared/pages', topic + '.md')
const partial = path.join(path.dirname(source), '_example.mdx')
const asset = path.join(path.dirname(source), 'example.svg')
const run = (...args) => execFileSync(process.execPath, [path.join(copy, 'run.cjs'), ...args], {stdio: 'inherit'})
const read = file => fs.readFileSync(file, 'utf8')
function setExample(value) {
  fs.writeFileSync(partial, 'Example ' + value + '\n')
  fs.writeFileSync(asset, '<svg width="12" height="12" xmlns="http://www.w3.org/2000/svg"><title>' + value + '</title><!--' + 'x'.repeat(12000) + '--></svg>')
}
function verify(product, version, expected) {
  const file = path.join(copy, product, 'build', version, topic, 'index.html')
  const html = read(file)
  assert.ok(html.includes('Example ' + expected), file + ' should show ' + expected)
  assert.equal(html.includes('id="promise-testing-framework"'), product === 'ske')
  assert.ok(html.includes('href="/' + (version ? version + '/' : '') + 'promises/build/write-your-first-promise/'))
  assert.match(html, /name="robots" content="noindex/)
  assert.doesNotMatch(html, /Copy as Markdown/)
  const footer = html.match(/<footer class="[^"]*footer--dark[^"]*">.*?<\/footer>/s)?.[0]
  for (const text of ['Getting Started', 'GitHub', 'Privacy Policy', 'Developer resources', 'Syntasso Limited']) {
    assert.ok(footer?.includes(text), text)
  }
  assert.doesNotMatch(footer, /scarf\.sh/)
  const prefix = '/' + (version ? version + '/' : '')
  for (const resource of ['docs.tar.gz', 'schemas/', 'llms.txt']) {
    assert.ok(footer?.includes('href="' + prefix + resource + '"'), resource)
  }
  const root = path.join(copy, product, 'build', version)
  assert.doesNotMatch(footer, /llms-full/)
  const directory = read(path.join(root, 'schemas/index.html'))
  assert.match(directory, /href="promise-v1alpha1.json"/)
  assert.equal(directory.includes('href="upgradeplan-v1alpha1.json"'), product === 'ske')
  for (const folder of ['', 'reference/']) {
    const index = read(path.join(root, folder, 'llms.txt'))
    assert.ok(index.includes('](' + prefix + folder + 'llms-full.txt)'))
    assert.ok(index.includes('](' + prefix + 'schemas/promise-v1alpha1.md)'))
  }
  const reference = read(path.join(root, 'reference/kratix-api/state-stores/index.html'))
  for (const kind of ['gitstatestore', 'bucketstatestore']) {
    assert.ok(reference.includes('href="' + prefix + 'schemas/' + kind + '-v1alpha1.json'), kind)
  }
  assert.match(reference, /rel="describedby"/)
  assert.doesNotMatch(reference, /type="text\/markdown"/)
  assert.doesNotMatch(html, /rel="describedby"/)
  const md = read(path.join(root, topic + '.md'))
  assert.ok(md.includes('Example ' + expected))
  assert.equal(md.includes('Promise Testing Framework'), product === 'ske')
  assert.match(md, /## Preview with dry runs/)
  assert.doesNotMatch(md, /import Example|<Example|hash-link/)
  assert.ok(read(path.join(root, 'llms.txt')).includes(topic + '.md'))
  assert.ok(read(path.join(root, 'llms-full.txt')).includes(md))
  assert.ok(!read(path.join(root, 'reference/llms.txt')).includes(topic + '.md'))
  assert.ok(!fs.existsSync(path.join(root, 'start-here/quick-start.md')))
  assert.ok(html.includes('type="text/markdown"'))
  const unpacked = fs.mkdtempSync(path.join(temp, 'unpacked-'))
  tar.x({cwd: unpacked, file: path.join(root, 'docs.tar.gz'), sync: true})
  const local = read(path.join(unpacked, topic + '.md'))
  assert.ok(local.includes('Example ' + expected))
  assert.ok(local.includes('](write-your-first-promise.md)'))
  assert.ok(read(path.join(unpacked, 'llms-full.txt')).includes('](promises/build/write-your-first-promise.md)'))
  assert.ok(read(path.join(unpacked, 'schemas/promise-v1alpha1.md')).includes('](promise-v1alpha1.json)'))
  assert.ok(fs.existsSync(path.join(unpacked, 'schemas/promise-v1alpha1.json')))
  assert.equal(fs.existsSync(path.join(unpacked, 'schemas/upgradeplan-v1alpha1.json')), product === 'ske')
  const image = read(path.join(unpacked, topic + '.md')).match(/!\[Example\]\(([^)]+)\)/)?.[1]
  assert.ok(image && image.includes('assets/'), md.slice(-300))
  const original = expected === 'corrected' ? 'first' : expected
  assert.ok(read(path.resolve(unpacked, path.dirname(topic), image)).includes('<title>' + original + '</title>'))
}

try {
  fs.symlinkSync(path.resolve(__dirname, '../node_modules'), path.join(temp, 'node_modules'), 'dir')
  for (const file of ['babel.config.js', 'footer.cjs']) {
    fs.copyFileSync(path.resolve(__dirname, '..', file), path.join(temp, file))
  }
  fs.cpSync(__dirname, copy, {
    recursive: true, dereference: true,
    filter: file => !/^(ske|kratix)\/(build|docs|node_modules|\.docusaurus|versions\.json|versioned_docs|versioned_sidebars)$/
      .test(path.relative(__dirname, file)),
  })
  const related = path.join(path.dirname(source), 'write-your-first-promise.md')
  for (const file of [source, related]) fs.writeFileSync(file, read(file).replaceAll('<!-- TODO -->', ''))
  fs.appendFileSync(source, '\nimport Example from "./_example.mdx"\n\n<Example />\n\n![Example](./example.svg)\n')
  setExample('first')
  run('snapshot', 'ske', '0.0.1')
  setExample('latest')
  run('snapshot', 'ske', '0.0.2')
  setExample('upcoming')
  const previous = path.join(copy, 'ske/versioned_docs/version-0.0.1/promises/build')
  assert.match(read(path.join(previous, 'example.svg')), /first/)
  fs.writeFileSync(path.join(previous, '_example.mdx'), 'Example corrected\n')
  run('build', 'ske')
  run('build', 'kratix')
  verify('ske', '0.0.1', 'corrected')
  verify('ske', '', 'latest')
  verify('ske', 'next', 'upcoming')
  verify('kratix', '', 'upcoming')
  console.log('Verified two SKE snapshots, Next and Kratix.')
} finally {
  fs.rmSync(temp, {recursive: true, force: true})
}
