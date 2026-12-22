const test = require('node:test')
const assert = require('node:assert/strict')
const Ajv = require('ajv')
const {createDocument} = require('@mixmark-io/domino')
const {markdown, scope} = require('./export/markdown.cjs')
const {extract, filename, jsonSchema} = require('./export/schemas.cjs')

test('rendered Markdown carries both tabs, warnings, tables, links and exact code', () => {
  const article = createDocument(`<article><h1>Test</h1>
    <h2>Install<a class="hash-link">#</a></h2>
    <ul role="tablist"><li role="tab">Git</li><li role="tab">Bucket</li></ul>
    <div><div role="tabpanel"><p>Commit</p></div><div hidden role="tabpanel"><p>Upload</p></div></div>
    <div class="theme-admonition"><div>Warning</div><p>Check the context.</p></div>
    <pre class="language-yaml"><code><div class="token-line">spec:<br></div><div class="token-line">  name: example<br></div></code></pre>
    <button>Copy</button><a href="../other/#field">Reference</a>
    <table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>spec</td></tr></tbody></table></article>`).querySelector('article')
  const text = markdown(article, {title: 'Test', product: 'ske', version: '1.2.0', url: 'https://example.org/1.2.0/test/'})
  assert.match(text, /^# Test\n\nSKE · 1.2.0/)
  assert.match(text, /\*\*Git\*\*\s+Commit\s+\*\*Bucket\*\*\s+Upload/)
  assert.match(text, /> Warning[\s\S]+> Check the context\./)
  assert.ok(text.includes('```yaml\nspec:\n  name: example\n```'))
  assert.ok(text.includes('[Reference](https://example.org/1.2.0/other/#field)'))
  assert.match(text, /\| Name \|/)
  assert.doesNotMatch(text, /Copy|Install#/)
  assert.ok(article.querySelector('button'), 'copying leaves the visible page intact')
  assert.equal(scope('kratix', 'current'), 'Kratix · latest')
  assert.equal(scope('ske', 'current'), 'SKE · Next (unreleased)')
})

test('the generator skips versions the release does not serve', () => {
  const manifest = `kind: CustomResourceDefinition
spec:
  group: example.org
  names: {kind: Example}
  versions:
    - name: v2
      served: false
    - name: v1
      served: true
      schema:
        openAPIV3Schema:
          type: object
          required: [spec]
          properties:
            spec: {type: object}`
  const entries = extract(manifest, 'https://example.org/crds.yaml')
  assert.deepEqual(entries.map(filename), ['example-v1.json'])
  assert.deepEqual(jsonSchema(entries[0]).required, ['apiVersion', 'kind', 'spec'])
  assert.throws(() => extract('kind: Deployment', 'example'), /No served CRDs/)
})

for (const product of ['kratix', 'ske']) {
  test(product + ' publishes valid schemas for its own APIs', () => {
    const entries = require('./' + product + '/pages/_crds.json')
    assert.equal(entries.some(e => e.kind === 'UpgradeRun'), product === 'ske')
    const ajv = new Ajv({strict: false, validateFormats: false})
    for (const entry of entries) {
      const validate = ajv.compile(jsonSchema(entry))
      assert.match(entry.sha256, /^[a-f0-9]{64}$/)
      if (entry.kind !== 'Promise') continue
      const promise = {kind: 'Promise', apiVersion: entry.apiVersion, metadata: {name: 'demo'}, spec: {}}
      assert.ok(validate(promise))
      assert.ok(!validate({...promise, kind: 'Destination'}))
      assert.ok(!validate({...promise, apiVersion: 'example.org/v2'}))
      assert.ok(!validate({...promise, spec: {workflows: 42}}))
    }
  })
}
