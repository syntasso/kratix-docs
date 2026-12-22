const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const {readPages, statuses} = require('./content.cjs')

function report(pages, changed = []) {
  const lines = ['# Documentation inventory', '',
    statuses.map(s => pages.filter(p => p.status === s).length + ' ' + s).join(' · '), '']
  const review = pages.filter(p => p.sources.some(file => changed.includes(file)))
  if (review.length) {
    lines.push('## Production changes to review', '')
    for (const p of review) lines.push('- [' + p.source + '](' + p.source + ') — ' +
      p.sources.filter(file => changed.includes(file)).join(', '))
    lines.push('')
  }
  lines.push('| Topic | Scope | Status | Owner | Production sources |',
    '|---|---|---|---|---|')
  for (const p of pages) {
    const links = p.sources.map(file => '[' + path.basename(file) + '](../' + file + ')')
    lines.push('| [' + p.title + '](' + p.source + ') | ' + p.scope + ' | ' +
      p.status + ' | ' + (p.owner || 'Unassigned') + ' | ' + links.join(', ') + ' |')
  }
  return lines.join('\n') + '\n'
}

if (require.main === module) {
  const base = process.argv[2]
  const changed = base ? execFileSync('git', ['diff', '--name-only', '--no-renames', base, '--', 'docs/'],
    {encoding: 'utf8'}).split('\n') : []
  const content = report(readPages(), changed)
  fs.writeFileSync(path.join(__dirname, 'inventory.md'), content)
  console.log('Wrote sites/inventory.md')
  if (process.env.GITHUB_STEP_SUMMARY) {
    const root = 'https://github.com/syntasso/kratix-docs/blob/' + process.env.GITHUB_SHA + '/'
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, content.replace(/\]\((\.\.\/)?/g,
      (_, parent) => '](' + root + (parent ? '' : 'sites/')))
  }
}
module.exports = {report}
