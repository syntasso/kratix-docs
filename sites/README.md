# Write a page for the new Kratix and SKE sites

Work in `sites/` for the Promise v1 rewrite. Changes to the current production documentation still belong in the root `docs/` directory.

## Run both previews

From the repository root, use Node.js 22 or later and the repository's Yarn version. Install dependencies once.

```bash
corepack enable
yarn install --immutable
yarn preview:inventory
```

The inventory command prints the percentage written and a breakdown by section. Open the generated `sites/inventory.md` for links to each topic and its known production sources. Git ignores this file.

Run these commands in separate terminals.

```bash
yarn preview:docs start kratix
```

```bash
yarn preview:docs start ske
```

Open [Kratix](http://localhost:3100) and [SKE](http://localhost:3101). Both previews watch their source files. Restart after changing navigation or configuration.

## Take a page

1. Follow a topic link in the inventory. Edit the file under `shared/pages`, `kratix/pages` or `ske/pages`. Its directory determines who sees it. The two Quick start guides share a route but have separate sources.
2. Claim the section and link your draft PR in the milestone checklist. Leave the `<!-- TODO -->` comment in place while writing.
3. Fill in the suggested headings. Check the source mappings against the material you actually use. Add repository-relative paths to `sources` for any other production pages you draw from. Leave it empty for entirely new material.
4. Remove the standalone `<!-- TODO -->` line when the page is written. Check both previews for shared pages and run `yarn preview:inventory` again. Tick the matching task in the milestone after merge.

The report counts a shared page once. Each block between `<!-- SKE -->` and `<!-- /SKE -->` has its own task. Leave its TODO in place if only the shared text is finished. Each marker displays an outline notice in the relevant preview. Removing it counts the text as written. Reviewers still need to verify the content.

The [shared testing guide](shared/pages/promises/build/test-a-promise.md) illustrates the pattern. Both sites show the same example. To include a section only in SKE, put these markers on separate lines in a shared Markdown file.

```markdown
<!-- SKE -->
## Promise Testing Framework

<!-- TODO -->

Use the [kratix test CLI](../../reference/kratix-test-cli.md) to test the pipeline.
<!-- /SKE -->
```

Keep product-specific links inside their section. Use relative file links so the same topic works in snapshots. Keep images and imported partials under the relevant `pages/` directory. Prefix partial filenames with an underscore. Live imports from outside that directory can change historical docs.

The build combines each product's pages with the shared files. It writes to `sites/kratix/docs/` and `sites/ske/docs/`. **Edits to generated files will be lost** when the next build or local server refreshes them.

## Check a change

```bash
yarn preview:test
yarn preview:inventory origin/main
yarn preview:docs build kratix
yarn preview:docs build ske
yarn build
```

The inventory comparison lists every mapped topic affected by a change under the original `docs/` directory. The PR workflow writes the same report to its job summary. Unfinished tasks do not block a PR. A change to an unmapped production page needs a manual check.

Kratix always shows the latest documentation. Only SKE has a Releases and support section. Community is a direct link in the Kratix sidebar.

The sections in [navigation.json](navigation.json) use paths relative to `pages/`, without extensions. Reorder entries there to preserve URLs. Only edit the navigation when the agreed structure changes. Add an entry once for both products. Empty groups disappear automatically. If adding or removing pages, update the design counts in [content.test.cjs](content.test.cjs).

## Rehearse a distribution release

```bash
node sites/rehearse.cjs
```

This creates two disposable SKE snapshots in a temporary copy. It edits a shared partial and image, corrects the older snapshot and checks the rendered pages for both releases, Next and Kratix. It leaves the working sites unchanged.

The version selector appears once there is a snapshot. The first real snapshot is due at the coordinated Promise v1 launch. To cut one, run the following from the repository root with the distribution version.

```bash
yarn preview:docs snapshot ske <VERSION>
```

Review `sites/ske/versions.json`, `versioned_docs/` and `versioned_sidebars/`. Latest uses the root URL, earlier releases use their version prefix, and the editable content appears under `/next/`. Correct an earlier release in its snapshot and apply relevant changes to the working source separately. Component releases do not create new snapshots.

## How a merge reaches the LRE

A merge to `main` builds the affected sites. Shared changes build both. Each successful build publishes its static files under `public/` on an independent branch. The commit subject records the source commit. A late build cannot overwrite a newer publication.

| Preview | Output branch |
|---|---|
| [Kratix](https://kratix-docs.catstage.dev) | `preview-kratix` |
| [SKE](https://ske-docs.catstage.dev) | `preview-ske` |

Each LRE App runs nginx and git-sync. Every 30 seconds git-sync checks its public branch without credentials. It switches a symbolic link after a complete checkout. During a Git outage, nginx serves the last successful checkout. A new pod returns HTTP 503 until its first sync succeeds.

The previews are public. Keep sensitive material out of them. Pages carry `noindex` and the preview workflow does not submit them to production search.

### Check a missing update

1. Check **Publish documentation previews** for the affected product. A manual run from main rebuilds both sites.
2. Compare the latest output commit subject with the expected source revision. A product-specific change leaves the other branch alone.
3. Allow one polling interval plus download time. If the branch is current but the page is stale, check the App logs for fetch errors.

### Deploy the servers

Only changes to the server or its build workflow require a new image. **Build documentation preview servers** tags each product image with the Git tree ID of `sites/server`. Before the initial LRE merge, check both output branches and confirm the App pins match the workflow summary and the worker can pull them.

For a server change, update the App pins in the LRE after the image tests pass. Ordinary page edits need no image build, LRE PR or pod restart.

To test publication, outage recovery and out-of-order builds with a disposable Git remote, run from the repository root with Docker running.

```bash
docker build --build-arg PRODUCT=kratix -t kratix-preview sites/server
sites/server/test.sh kratix-preview kratix
```

## Download documentation and schemas

The **Developer resources** footer links to the current version’s archive, schema catalogue and Markdown index. Completed pages link to Markdown in the HTML head using `rel="alternate"`. Applicable reference pages also link to their served JSON schemas using `rel="describedby"`.

The footer and discovery links appear in static builds. The development server does not generate downloads.

```bash
yarn preview:docs build ske
yarn preview:docs serve ske --port 3201
```

Open [the local SKE index](http://localhost:3201/llms.txt). Use `kratix` and port `3200` for the other site. The index links to the combined text and resolves schema links on the same host.

| Path relative to the product or version root | Contents |
|---|---|
| `llms.txt` and `llms-full.txt` | Page index and combined text, including generated API field summaries |
| `reference/llms.txt` and `reference/llms-full.txt` | Reference pages and API summaries only |
| `index.md` or `<topic>.md` | Completed home page or topic, with the trailing slash replaced by `.md` |
| `schemas/` | Browse JSON schemas and Markdown field summaries by resource and API version |
| `schemas/index.json` | Available schemas, API versions, source manifests and their SHA-256 digests |
| `schemas/promise-v1alpha1.json` and `schemas/promise-v1alpha1.md` | Example schema and generated field summary |
| `docs.tar.gz` | Offline copy of the indexes, Markdown, linked local assets and JSON schemas |

Each SKE version has its own files. For example, after the first release, `/next/llms.txt` lists upcoming material separately from `/llms.txt`. Kratix has one set of files at the root.

A TODO in the rendered product excludes the page from generated Markdown, indexes and archives. A TODO inside an SKE-only block therefore holds back only the SKE copy. Unlisted pages are also excluded. The generated schema summaries remain available while the guides are outlines.

Keep documentation visible to readers. The exporter omits explicitly hidden HTML and common inline hiding styles, and preserves labelled tabs and expandable details. It cannot evaluate external CSS or determine the intent of prose. Review generated content alongside the page.

Use relative Markdown links and local assets. Links to included articles work offline. External links and source citations need network access. Provide text for diagrams and avoid lazy tabs because the export reads the pre-rendered article, including every tab panel.

## Refresh API schemas

The builds use the reviewed `pages/_crds.json` inputs stored with each product. Docusaurus copies them into each SKE snapshot. Normal builds work without network access to the release servers.

1. Choose the published distribution and component versions in [schemas.cjs](export/schemas.cjs). Kratix tracks its public latest release. Each refresh records the exact manifest digest.
2. Run `yarn preview:schemas` from the repository root. It reads public manifests and keeps only served CRD versions.
3. Review the schema changes, run `yarn preview:test` and rebuild both sites. Include updated inputs in the release PR before cutting a snapshot. Check the release sources in each generated catalogue.

JSON Schema covers the published structural fields and checks `apiVersion` and `kind`. Kubernetes admission, CEL rules, defaulting and controller behaviour still require verification against the relevant installation.
