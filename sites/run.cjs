const fs = require('node:fs')
const path = require('node:path')
const {spawn} = require('node:child_process')
const {compose, products} = require('./content.cjs')

const [command, product, ...args] = process.argv.slice(2)
if (!['build', 'start', 'snapshot', 'serve'].includes(command) || !products.includes(product)) {
  throw Error('Usage: yarn preview:docs <build|start|serve|snapshot> <kratix|ske> [options]')
}
if (command === 'snapshot' && (product !== 'ske' || args.length !== 1 || !/^v?\d+\.\d+\.\d+$/.test(args[0]))) {
  throw Error('Usage: yarn preview:docs snapshot ske <VERSION> (for example 0.0.1)')
}

const cwd = path.join(__dirname, product)
if (command !== 'serve') compose(product)
if (command === 'start' || command === 'serve') {
  args.unshift('--no-open')
  if (!args.includes('--port')) args.push('--port', product === 'ske' ? '3101' : '3100')
}
const watchers = []
if (command === 'start') {
  let timer
  for (const scope of ['shared', product]) {
    watchers.push(fs.watch(path.join(__dirname, scope, 'pages'), {recursive: true}, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        try { compose(product) } catch (error) { console.error(error.message) }
      }, 120)
    }))
  }
}

const cli = require.resolve('@docusaurus/core/bin/docusaurus.mjs')
const child = spawn(process.execPath, [cli, command === 'snapshot' ? 'docs:version' : command, ...args],
  {cwd, stdio: 'inherit'})
child.on('exit', code => {
  for (const watcher of watchers) watcher.close()
  process.exitCode = code ?? 1
})
