const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const yaml = require('js-yaml')

// Only published distribution artefacts belong in this public repository.
const releases = 'https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases'
const inputs = {
  kratix: ['https://github.com/syntasso/kratix/releases/download/latest/kratix.yaml'],
  ske: [
    releases + '/ske/v0.69.0/ske-distribution.yaml',
    releases + '/ske-operator/v0.41.0/ske-operator-distribution.yaml',
    releases + '/ske-portal-controller/v0.18.4/ske-portal-controller.yaml',
    releases + '/k8s-health-agent/v0.16.12/k8s-health-agent.yaml',
  ],
}

function extract(text, url) {
  const entries = []
  const sha256 = createHash('sha256').update(text).digest('hex')
  for (const crd of yaml.loadAll(text)) {
    if (crd?.kind !== 'CustomResourceDefinition') continue
    const {group, names: {kind}, versions} = crd.spec
    for (const {name, served, schema} of versions) {
      if (!served) continue
      if (!schema?.openAPIV3Schema?.properties) throw Error('Missing schema for ' + kind)
      entries.push({kind, apiVersion: group + '/' + name, url, sha256, definition: schema.openAPIV3Schema})
    }
  }
  if (!entries.length) throw Error('No served CRDs in ' + url)
  return entries
}

function filename(entry) {
  return entry.kind.toLowerCase() + '-' + entry.apiVersion.split('/')[1] + '.json'
}

function jsonSchema({kind, apiVersion, definition, url, sha256}) {
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    title: kind + ' (' + apiVersion + ')',
    $comment: 'Extracted from ' + url + ' (SHA-256 ' + sha256 + '). Kubernetes admission rules still apply.',
    ...definition,
    required: [...new Set(['apiVersion', 'kind', ...(definition.required || [])])],
    properties: {
      ...definition.properties,
      apiVersion: {...definition.properties.apiVersion, const: apiVersion},
      kind: {...definition.properties.kind, const: kind},
    },
  }
}

function fieldSummary({kind, apiVersion, definition, url}, name, schemaLink) {
  const lines = ['# ' + kind, '', name + ' · `' + apiVersion + '`', '',
    '[JSON Schema](' + schemaLink + ') · [Release manifest](' + url + ')', '',
    'Generated from the served CRD. Kubernetes admission rules still apply.', '']
  const spec = definition.properties.spec
  const target = spec?.properties ? spec : definition
  lines.push(target === spec ? '## Top-level spec fields' : '## Top-level fields', '')
  for (const [key, field] of Object.entries(target.properties)) {
    const required = target.required?.includes(key) ? ', required' : ''
    const type = field.type || (field['x-kubernetes-int-or-string'] ? 'integer or string' : 'see schema')
    const label = (target === spec ? 'spec.' : '') + key
    lines.push('- `' + label + '` (' + type + required + ') ' + (field.description || '').replace(/\s+/g, ' '))
  }
  return lines.join('\n') + '\n'
}

// Refresh explicitly. A normal build never fetches a moving release or changes an old snapshot.
async function refresh() {
  const updates = []
  for (const [product, urls] of Object.entries(inputs)) {
    const entries = []
    for (const url of urls) {
      const response = await fetch(url)
      if (!response.ok) throw Error(url + ' returned ' + response.status)
      entries.push(...extract(await response.text(), url))
    }
    entries.sort((a, b) => filename(a).localeCompare(filename(b)))
    if (new Set(entries.map(filename)).size !== entries.length) throw Error('Duplicate schema for ' + product)
    updates.push({product, entries})
  }
  for (const {product, entries} of updates) {
    const file = path.join(__dirname, '..', product, 'pages', '_crds.json')
    fs.writeFileSync(file, '[\n' + entries.map(entry => JSON.stringify(entry)).join(',\n') + '\n]\n')
    console.log(product, entries.length, 'served schemas')
  }
}

if (require.main === module) refresh().catch(error => { console.error(error); process.exitCode = 1 })
module.exports = {extract, filename, jsonSchema, fieldSummary}
