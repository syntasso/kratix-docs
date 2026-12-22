const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const {readPages} = require('./content.cjs')
const navigation = require('./navigation.json')

function completed(items) {
  return items.filter(item => !item.todo).length
}

function topicIds(items) {
  return items.flatMap(item => typeof item === 'string' ? item : topicIds(item.items))
}

function summary(pages) {
  const sections = pages.flatMap(p => p.sections)
  const total = pages.length + sections.length
  const done = completed(pages) + completed(sections)
  const percent = total ? Math.round(1000 * done / total) / 10 : 0
  const lines = [
    done + ' of ' + total + ' tasks complete (' + percent + '%) · ' + (total - done) + ' to write',
    completed(pages) + ' of ' + pages.length + ' pages · ' + completed(sections) + ' of ' + sections.length + ' SKE sections',
    '',
    '| Section | Complete | To write | Total |',
    '|---|---:|---:|---:|',
  ]
  for (const {label, items} of navigation) {
    const ids = new Set(topicIds(items))
    const tasks = pages.filter(page => ids.has(page.id)).flatMap(page => [page, ...page.sections])
    if (!tasks.length) continue
    const count = completed(tasks)
    lines.push('| ' + label + ' | ' + count + ' | ' + (tasks.length - count) + ' | ' + tasks.length + ' |')
  }
  return lines.join('\n')
}

function report(pages, changed = []) {
  const lines = ['# Documentation inventory', '', summary(pages), '']
  const review = pages.filter(p => p.sources.some(file => changed.includes(file)))
  if (review.length) {
    lines.push('## Production changes to review', '')
    for (const p of review) lines.push('- [' + p.source + '](' + p.source + ') — ' +
      p.sources.filter(file => changed.includes(file)).join(', '))
    lines.push('')
  }
  lines.push('| Topic | Scope | Writing | Production sources |', '|---|---|---|---|')
  for (const p of pages) {
    const links = p.sources.map(file => '[' + path.basename(file) + '](../' + file + ')')
    lines.push('| [' + p.title + '](' + p.source + ') | ' + p.scope + ' | ' +
      (p.todo ? 'To write' : 'Complete') + ' | ' + links.join(', ') + ' |')
    for (const section of p.sections) {
      lines.push('| [' + p.title + ' / ' + section.title + '](' + p.source + ') | SKE section | ' +
        (section.todo ? 'To write' : 'Complete') + ' | |')
    }
  }
  return lines.join('\n') + '\n'
}

if (require.main === module) {
  const base = process.argv[2]
  const changed = base ? execFileSync('git', ['diff', '--name-only', '--no-renames', base, '--', 'docs/'],
    {encoding: 'utf8'}).split('\n') : []
  const pages = readPages()
  const content = report(pages, changed)
  fs.writeFileSync(path.join(__dirname, 'inventory.md'), content)
  console.log(summary(pages))
  console.log('\nWrote sites/inventory.md')
  if (process.env.GITHUB_STEP_SUMMARY) {
    const root = 'https://github.com/syntasso/kratix-docs/blob/' + process.env.GITHUB_SHA + '/'
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, content.replace(/\]\((\.\.\/)?/g,
      (_, parent) => '](' + root + (parent ? '' : 'sites/')))
  }
}
module.exports = {report}
