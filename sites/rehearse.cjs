// Exercise snapshots in an isolated copy. Never edit a contributor's working pages or snapshots.
const assert = require('node:assert/strict')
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
  fs.writeFileSync(asset, '<svg width="12" height="12" xmlns="http://www.w3.org/2000/svg"><title>' + value + '</title></svg>')
}
function verify(product, version, expected) {
  const file = path.join(copy, product, 'build', version, topic, 'index.html')
  const html = read(file)
  assert.ok(html.includes('Example ' + expected), file + ' should show ' + expected)
  assert.equal(html.includes('id="promise-testing-framework"'), product === 'ske')
  assert.ok(html.includes('href="/' + (version ? version + '/' : '') + 'promises/build/write-your-first-promise/'))
  assert.match(html, /name="robots" content="noindex/)
}

try {
  fs.symlinkSync(path.resolve(__dirname, '../node_modules'), path.join(temp, 'node_modules'), 'dir')
  fs.copyFileSync(path.resolve(__dirname, '../babel.config.js'), path.join(temp, 'babel.config.js'))
  fs.cpSync(__dirname, copy, {
    recursive: true, dereference: true,
    filter: file => !/^(ske|kratix)\/(build|docs|node_modules|\.docusaurus|versions\.json|versioned_docs|versioned_sidebars)$/
      .test(path.relative(__dirname, file)),
  })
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
