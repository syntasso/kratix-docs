const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sample = JSON.parse(read('src/data/roadmap.sample.json'));

test('the real roadmap data file is git-ignored', () => {
  assert.match(read('.gitignore'), /^\/src\/data\/roadmap\.json$/m);
});

test('the build uses roadmap.json when it exists, otherwise the sample', () => {
  const {roadmapDataPath} = require('../plugins/roadmap-data.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-'));
  fs.mkdirSync(path.join(dir, 'src/data'), {recursive: true});
  assert.equal(roadmapDataPath(dir), path.join(dir, 'src/data/roadmap.sample.json'));
  fs.writeFileSync(path.join(dir, 'src/data/roadmap.json'), '{}');
  assert.equal(roadmapDataPath(dir), path.join(dir, 'src/data/roadmap.json'));
});

test('a change of data file invalidates the webpack cache', () => {
  const plugin = require('../plugins/roadmap-data.cjs');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-'));
  fs.mkdirSync(path.join(dir, 'src/data'), {recursive: true});
  const version = () => {
    const config = {cache: {type: 'filesystem', version: 'base'}};
    plugin({siteDir: dir}).configureWebpack(config);
    return config.cache.version;
  };
  const sampleVersion = version();
  fs.writeFileSync(path.join(dir, 'src/data/roadmap.json'), '{}');
  assert.notEqual(version(), sampleVersion);
  assert.match(version(), /^base/);
});

test('the type-only file is not a route', () => {
  assert.match(read('docusaurus.config.js'), /exclude: \[[^\]]*"\*\*\/types\.ts"/);
});

test('the sample has enough items in each column', () => {
  const count = column => sample.items.filter(i => i.column === column).length;
  assert.ok(count('now') >= 1);
  assert.ok(count('next') >= 2);
  assert.ok(count('later') >= 3);
  assert.ok(count('shipped') >= 8);
});

// The same rules as roadmap.schema.json in the private roadmap repository.
test('the sample follows the data contract', () => {
  const date = /^\d{4}-\d{2}-\d{2}$/;
  const allowed = ['id', 'title', 'column', 'products', 'releaseLevel', 'started', 'completed', 'releasedIn', 'userStory', 'summary', 'announcement', 'docs'];
  assert.deepEqual(Object.keys(sample).sort(), ['items', 'syncedAt']);
  assert.match(sample.syncedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
  for (const item of sample.items) {
    const keys = Object.keys(item);
    assert.ok(keys.every(k => allowed.includes(k)), item.id);
    assert.ok(['now', 'next', 'later', 'shipped'].includes(item.column), item.id);
    for (const k of keys.filter(k => k !== 'products')) assert.ok(typeof item[k] === 'string' && item[k].length > 0, item.id + ' ' + k);
    if (item.products) {
      assert.ok(item.products.length > 0 && item.products.every(p => ['Kratix', 'SKE', 'SKA'].includes(p)), item.id);
      assert.equal(new Set(item.products).size, item.products.length, item.id);
    }
    for (const k of ['started', 'completed']) if (item[k]) assert.match(item[k], date, item.id);
    for (const k of ['announcement', 'docs']) if (item[k]) assert.match(item[k], /^https?:\/\//, item.id);
    if (item.column === 'later') assert.deepEqual(keys.sort(), ['column', 'id', 'title'], item.id);
    if (item.column === 'shipped') assert.ok(item.completed && !item.started, item.id);
    else assert.ok(!item.completed && !item.releasedIn && !item.announcement, item.id);
    if (item.column === 'next') assert.ok(!item.started, item.id);
  }
  assert.equal(new Set(sample.items.map(i => i.id)).size, sample.items.length);
});

test('the sample has every optional field both present and missing', () => {
  const uses = {
    products: ['now', 'next', 'shipped'], releaseLevel: ['now', 'next', 'shipped'], started: ['now'],
    releasedIn: ['shipped'], userStory: ['now', 'next', 'shipped'], summary: ['now', 'next', 'shipped'],
    announcement: ['shipped'], docs: ['now', 'next', 'shipped'],
  };
  for (const [field, columns] of Object.entries(uses)) {
    const items = sample.items.filter(i => columns.includes(i.column));
    assert.ok(items.some(i => field in i), field + ' present');
    assert.ok(items.some(i => !(field in i)), field + ' missing');
  }
  assert.ok(sample.items.some(i => i.column === 'shipped' && !i.announcement && !i.docs), 'a shipped item with no links');
});

test('the sample uses only invented names', () => {
  const text = JSON.stringify(sample);
  for (const real of [/Portal Controller/i, /Backstage/i, /Cortex/i, /SKE v\d/, /Kratix v\d/, /Health Agent/i, /Lift/, /Syntasso/i]) {
    assert.doesNotMatch(text, real);
  }
  for (const item of sample.items.filter(i => i.announcement || i.docs)) {
    for (const url of [item.announcement, item.docs].filter(Boolean)) assert.match(url, /^https:\/\/example\.com\//);
  }
});

const page = path.join(root, 'build/roadmap.html');

test('the built page shows the columns, counts and shipped items', {skip: !fs.existsSync(page) && 'run yarn build first'}, () => {
  const html = fs.readFileSync(page, 'utf8');
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const count = column => sample.items.filter(i => i.column === column).length;
  assert.match(text, /Syntasso Kratix Enterprise roadmap/);
  assert.match(text, new RegExp(`Now ${count('now')} `));
  assert.match(text, new RegExp(`Next ${count('next')} `));
  assert.match(text, new RegExp(`Later ${count('later')} `));
  assert.match(html, /aria-label="Ideas we are exploring\. These are not commitments\."/);
  assert.match(text, /Recently shipped/);
  assert.match(text, new RegExp(`${count('shipped')} epics, most recent first\\.`));
  assert.match(text, /Show all shipped/);
  assert.match(text, /Last updated \d{1,2} \w+ \d{4}/);
  assert.match(html, /href="mailto:feedback@syntasso\.io"/);
  assert.doesNotMatch(html, /<a[^>]*href="\/roadmap"[^>]*>Roadmap<\/a>/, 'navbar link is hidden until approved');
  const shipped = sample.items.filter(i => i.column === 'shipped').sort((a, b) => b.completed.localeCompare(a.completed));
  const positions = shipped.slice(0, 6).map(i => html.indexOf(`id="${i.id}"`));
  assert.ok(positions.every(p => p > 0), 'six newest shipped items rendered');
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'newest first');
  assert.equal(html.indexOf(`id="${shipped[6].id}"`), -1, 'older shipped items hidden');
  for (const item of sample.items.filter(i => i.column === 'later')) {
    assert.match(html, new RegExp(`<li[^>]*id="${item.id}"`), 'later items are not details');
  }
  assert.doesNotMatch(html, /dangerouslySetInnerHTML/);
});

// The minifier can merge a [data-theme=dark] rule into an earlier one, before
// :root, so a :root default would win over the dark value.
test('theme-dependent roadmap colours are not set on :root', {skip: !fs.existsSync(page) && 'run yarn build first'}, () => {
  const css = fs.readdirSync(path.join(root, 'build/assets/css')).map(f => fs.readFileSync(path.join(root, 'build/assets/css', f), 'utf8')).join('');
  for (const rule of css.match(/[^{}]+\{[^{}]*--roadmap-item-bg:[^{}]*\}/g)) {
    assert.match(rule.split('{')[0], /data-theme/, rule.slice(0, 80));
  }
});
