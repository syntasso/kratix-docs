const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const yaml = require('js-yaml');

const root = path.join(__dirname, '..');
const script = path.join(root, 'scripts/roadmap-data/fetch-roadmap-data.cjs');
const workflow = file => yaml.load(fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'));

// Synthetic fixtures only: no real roadmap data or blocked terms belong in this public repo.
const BLOCKED = 'Zorblax Widgets';
const schema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  additionalProperties: false,
  required: ['syncedAt', 'items'],
  properties: {
    syncedAt: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'column'],
        properties: {
          id: { type: 'string', minLength: 1 },
          title: { type: 'string', minLength: 1 },
          column: { enum: ['now', 'next', 'later', 'shipped'] },
          products: { type: 'array', items: { enum: ['Kratix', 'SKE', 'SKA'] } },
          summary: { type: 'string', minLength: 1 },
        },
      },
    },
  },
};
const roadmap = (items) => ({ syncedAt: '2026-12-21T07:00:00Z', items });
const good = roadmap([
  { id: 'item-1', title: 'Sample: faster builds', column: 'now', products: ['Kratix'], summary: 'Builds take less time.' },
  { id: 'item-2', title: 'Sample: later idea', column: 'later' },
]);

// Serves the three files from the contents API path the deploy reads, from main only, with the token checked.
async function fakeGitHub(files) {
  const requests = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    requests.push({ path: url.pathname, ref: url.searchParams.get('ref'), auth: req.headers.authorization });
    const name = url.pathname.replace('/repos/syntasso/roadmap/contents/', '');
    const body = files[name];
    if (req.headers.authorization !== 'Bearer test-token' || url.searchParams.get('ref') !== 'main' || body === undefined) {
      res.writeHead(404).end('{"message":"Not Found"}');
      return;
    }
    res.writeHead(200).end(typeof body === 'string' ? body : JSON.stringify(body));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { url: `http://127.0.0.1:${server.address().port}`, requests, close: () => server.close() };
}

function files({ data = good, schemaFile = schema, terms = [BLOCKED] } = {}) {
  return {
    'public-roadmap/data/roadmap.json': data,
    'public-roadmap/data/roadmap.schema.json': schemaFile,
    'public-roadmap/blocked-terms.json': terms,
  };
}

async function run(served, { token = 'test-token', unreachable = false } = {}) {
  const server = await fakeGitHub(served);
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-')), 'roadmap.json');
  // Nothing listens on port 1, so an unreachable run's requests are refused.
  const env = { ...process.env, ROADMAP_API_URL: unreachable ? 'http://127.0.0.1:1' : server.url, ROADMAP_READ_TOKEN: token };
  try {
    return await new Promise(resolve => {
      execFile(process.execPath, [script, out], { env }, (error, stdout, stderr) => {
        resolve({ code: error ? error.code : 0, log: stdout + stderr, out, requests: server.requests });
      });
    });
  } finally {
    server.close();
  }
}

test('approved data that passes both checks is written for the build', async () => {
  const result = await run(files());
  assert.equal(result.code, 0, result.log);
  assert.deepEqual(JSON.parse(fs.readFileSync(result.out, 'utf8')), good);
  assert.deepEqual(result.requests.map(r => r.ref), ['main', 'main', 'main']);
});

test('data that fails the schema is not written and the log names only the item and field', async () => {
  const data = roadmap([{ id: 'item-1', title: 'Sample: secret plan', column: 'someday' }]);
  const result = await run(files({ data }));
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.match(result.log, /\/items\/0\/column/);
  assert.doesNotMatch(result.log, /someday|secret plan| must /);
});

test('a schema error path stops at the field, so a key inside a field is never logged', async () => {
  const loose = structuredClone(schema);
  loose.properties.items.items.properties.meta = { type: 'object', additionalProperties: { type: 'string' } };
  const data = roadmap([{ id: 'item-1', title: 'Sample: plan', column: 'now', meta: { [BLOCKED]: 5 } }]);
  const result = await run(files({ data, schemaFile: loose }));
  assert.notEqual(result.code, 0);
  assert.match(result.log, /\/items\/0\/meta /);
  assert.doesNotMatch(result.log, /zorblax/i);
});

test('items the term check cannot read fail even when the schema allows them', async () => {
  const data = roadmap([{ id: 'item-1', title: 'Sample: plan', column: 'now', meta: { [BLOCKED]: { note: BLOCKED } } }]);
  const result = await run(files({ data, schemaFile: {} }));
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.match(result.log, /\/items\/0 has a field that is not text/);
  assert.doesNotMatch(result.log, /zorblax/i);
});

test('data with no items fails the schema at the top level', async () => {
  const result = await run(files({ data: { syncedAt: '2026-12-21T07:00:00Z' } }));
  assert.notEqual(result.code, 0);
  assert.match(result.log, /schema at \/ \(required\)/);
});

test('a blocked term fails the check, names the item and field, and is never logged', async () => {
  const data = roadmap([
    { id: 'item-1', title: 'Sample: faster builds', column: 'now', summary: `Built with ZOR\u00ADBLAX-widgets in mind.` },
    { id: 'item-2', title: `Sample: ${BLOCKED} plan`, column: 'later' },
    { id: 'item-3', title: 'Sample: costs', column: 'next', summary: 'For \uFF3A\uFF4F\uFF52\uFF42\uFF4C\uFF41\uFF58 Widgets.' },
  ]);
  const result = await run(files({ data }));
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.match(result.log, /"Sample: faster builds" \(item-1\), field summary/);
  assert.match(result.log, /item item-2, field title/);
  assert.match(result.log, /\(item-3\), field summary/);
  assert.doesNotMatch(result.log, /zorblax|widgets|in mind/i);
});

test('a term inside a longer word is not a match', async () => {
  const data = roadmap([{ id: 'item-1', title: 'Sample: Zorblax Widgetsmith', column: 'later' }]);
  const result = await run(files({ data }));
  assert.equal(result.code, 0, result.log);
});

test('a failed download fails without writing data', async () => {
  for (const missing of Object.keys(files())) {
    const served = files();
    delete served[missing];
    const result = await run(served);
    assert.notEqual(result.code, 0, missing);
    assert.ok(!fs.existsSync(result.out), missing);
    assert.match(result.log, new RegExp(`Could not download ${missing}`));
  }
});

test('an unreachable API fails without writing data', async () => {
  const result = await run(files(), { unreachable: true });
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.match(result.log, /Could not download .*: request failed/);
});

test('a download that never answers times out', async () => {
  const server = http.createServer(() => {});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'roadmap-')), 'roadmap.json');
  const env = { ...process.env, ROADMAP_API_URL: `http://127.0.0.1:${server.address().port}`, ROADMAP_READ_TOKEN: 'test-token', ROADMAP_FETCH_TIMEOUT_MS: '200' };
  const result = await new Promise(resolve => {
    execFile(process.execPath, [script, out], { env, timeout: 10000 }, (error, stdout, stderr) => resolve({ error, log: stdout + stderr }));
  });
  server.closeAllConnections();
  server.close();
  assert.equal(result.error.code, 1, result.log);
  assert.ok(!fs.existsSync(out));
  assert.match(result.log, /Could not download .*: request failed/);
});

test('real data written by a local run is git-ignored', () => {
  assert.match(fs.readFileSync(path.join(root, '.gitignore'), 'utf8'), /^\/src\/data\/roadmap\.json$/m);
});

test('a missing token fails without downloading', async () => {
  const result = await run(files(), { token: '' });
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.equal(result.requests.length, 0);
});

test('data that is not JSON fails without logging it', async () => {
  const result = await run(files({ data: '{"title": Zorblax}' }));
  assert.notEqual(result.code, 0);
  assert.ok(!fs.existsSync(result.out));
  assert.match(result.log, /roadmap.json is not valid JSON/);
  assert.doesNotMatch(result.log, /zorblax/i);
});

test('a blocked-terms list that is empty or not all terms fails closed', async () => {
  for (const terms of [[], { term: BLOCKED }, [BLOCKED, 3]]) {
    const result = await run(files({ terms }));
    assert.notEqual(result.code, 0, JSON.stringify(terms));
    assert.ok(!fs.existsSync(result.out));
    assert.match(result.log, /blocked-terms.json is not a non-empty list of terms/);
    assert.doesNotMatch(result.log, /zorblax/i);
  }
});

test('deploy.yml runs on roadmap-published and checks the approved data before deploying', () => {
  const deploy = workflow('deploy.yml');
  assert.deepEqual(deploy.on.repository_dispatch, { types: ['roadmap-published'] });
  const steps = deploy.jobs['build-and-deploy'].steps;
  const fetch = steps.findIndex(s => s.run && s.run.includes('scripts/roadmap-data/fetch-roadmap-data.cjs'));
  const deployStep = steps.findIndex(s => s.run && s.run.includes('yarn deploy'));
  assert.ok(fetch >= 0 && fetch < deployStep);
  assert.equal(steps[fetch].env.ROADMAP_READ_TOKEN, '${{ secrets.ROADMAP_READ_TOKEN }}');
  assert.ok(!steps.slice(fetch, deployStep + 1).some(s => s['continue-on-error'] || s.if));
});

test('only the deploy gets the roadmap token, and no workflow here gets the Notion token', () => {
  const dir = path.join(root, '.github/workflows');
  for (const file of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.doesNotMatch(text, /NOTION_TOKEN/, file);
    if (file !== 'deploy.yml') assert.doesNotMatch(text, /ROADMAP_READ_TOKEN/, file);
  }
});
