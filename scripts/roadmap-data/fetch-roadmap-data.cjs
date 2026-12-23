// Downloads the approved roadmap data from syntasso/roadmap main, checks it
// against that repo's schema and blocked-terms list, and only then writes it
// where the /roadmap page reads it. Any failure exits non-zero and writes
// nothing, so the deploy stops and the sample data is never published.
//
// The matching rules are copied from public-roadmap/scripts/blockedTerms.ts in
// syntasso/roadmap; keep the two in step. Log lines never include the data's
// text or a matched term, because the terms are the names being kept private.
//
// Usage: ROADMAP_READ_TOKEN=<token> node scripts/roadmap-data/fetch-roadmap-data.cjs <output file>

const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');

const REPO = 'syntasso/roadmap';
const REF = 'main';
const DATA = 'public-roadmap/data/roadmap.json';
const SCHEMA = 'public-roadmap/data/roadmap.schema.json';
const TERMS = 'public-roadmap/blocked-terms.json';

async function download(apiUrl, token, file) {
  let res;
  try {
    res = await fetch(`${apiUrl}/repos/${REPO}/contents/${file}?ref=${REF}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch {
    throw new Error(`Could not download ${file}: request failed`);
  }
  if (!res.ok) throw new Error(`Could not download ${file}: HTTP ${res.status}`);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${file} is not valid JSON`);
  }
}

// One line per schema error, giving only where it is, such as /items/3/summary, and which rule failed.
function schemaErrors(schema, data) {
  const validate = new Ajv({ allErrors: true }).compile(schema);
  if (validate(data)) return [];
  return validate.errors.map(e => `${DATA} does not match the schema at ${e.instancePath || '/'} (${e.keyword})`);
}

// Returns each term found as a whole word, ignoring case, in a string field of an item.
function findBlockedTerms(items, terms) {
  const byKey = new Map(terms.map(t => t.trim()).filter(Boolean).map(t => [t.toLowerCase(), t]));
  const patterns = [...byKey.values()].map(term => ({ term, pattern: wordPattern(term) }));
  return items.flatMap(item =>
    Object.entries(item).flatMap(([field, value]) => {
      const texts = (Array.isArray(value) ? value : [value]).filter(t => typeof t === 'string').map(normalise);
      return patterns
        .filter(({ pattern }) => texts.some(t => pattern.test(t)))
        .map(({ term }) => ({ id: item.id, title: item.title, field, term }));
    }),
  );
}

// Folds compatibility forms (full-width letters, decomposed accents) and drops invisible characters that split a word.
function normalise(text) {
  return text.normalize('NFKC').replace(/[­​-‍⁠﻿]/g, '');
}

// Matches the term's words, separated by whitespace or dashes, with no letter, mark, digit or underscore on either side.
function wordPattern(term) {
  const words = normalise(term)
    .split(/[\s\p{Pd}]+/u)
    .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])${words.join('[\\s\\p{Pd}]+')}(?![\\p{L}\\p{M}\\p{N}_])`, 'iu');
}

// One line per item and field, never with the matched term or the field's text.
// An item whose title has a blocked term is named by its page ID instead.
function describeMatches(matches) {
  const blockedTitles = new Set(matches.filter(m => m.field === 'title').map(m => m.id));
  return matches.map(({ id, title, field }) => {
    const name = blockedTitles.has(id) ? `item ${id}` : `"${title}" (${id})`;
    return `Blocked term in ${name}, field ${field}`;
  });
}

// Returns the problems found; the data may be published only when there are none.
async function fetchAndCheck({ apiUrl, token, out }) {
  if (!token) return ['ROADMAP_READ_TOKEN is not set'];
  const [data, schema, terms] = await Promise.all([DATA, SCHEMA, TERMS].map(file => download(apiUrl, token, file)));
  // An empty list would let anything through, so treat it like a broken download.
  if (!Array.isArray(terms) || !terms.length || !terms.every(t => typeof t === 'string')) {
    return [`${TERMS} is not a non-empty list of terms`];
  }
  // The schema rules out fields the term check would not look at, such as nested objects.
  const errors = schemaErrors(schema, data);
  if (errors.length) return errors;
  const blocked = describeMatches(findBlockedTerms(data.items, terms));
  if (blocked.length) return blocked;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
  console.log(`Checked ${data.items.length} roadmap items from ${REPO}@${REF}`);
  return [];
}

if (require.main === module) {
  fetchAndCheck({ apiUrl: process.env.ROADMAP_API_URL || 'https://api.github.com', token: process.env.ROADMAP_READ_TOKEN, out: process.argv[2] })
    .catch(e => [e.message])
    .then(problems => {
      for (const line of problems) console.error(line);
      if (problems.length) {
        console.error('The roadmap data was not published.');
        process.exitCode = 1;
      }
    });
}
