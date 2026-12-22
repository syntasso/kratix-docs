# Write a page for the new Kratix and SKE sites

Work in `sites/` for the Promise v1 rewrite. Changes to the current production documentation still belong in the root `docs/` directory.

## Run both previews

From the repository root, use Node.js 22 or later and the repository's Yarn version. Install dependencies once.

```bash
corepack enable
yarn install --immutable
yarn preview:inventory
```

Open `sites/inventory.md` locally. It lists each topic, product scope, owner, writing status and known production sources. It is generated and ignored by Git.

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
2. Replace `owner: null` with your GitHub username and set `status: writing`. The outline notice disappears automatically. Use `review` when ready for feedback and `ready` once reviewed.
3. Fill in the suggested headings. Check the source mappings against the material you actually use. Add repository-relative paths to `sources` for any other production pages you draw from. Leave it empty for entirely new material.
4. Re-run `yarn preview:inventory` to verify the status and owner. Review the affected products locally before opening a PR.

The [shared testing guide](shared/pages/promises/build/test-a-promise.md) illustrates the pattern. Both sites show the same example. To include a section only in SKE, put these markers on separate lines in a shared Markdown file.

```markdown
<!-- SKE -->
## Promise Testing Framework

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

The inventory comparison lists every mapped topic affected by a change under the original `docs/` directory. The PR workflow writes the same report to its job summary. A change to an unmapped production page needs a manual check.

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

The preview workflow on main publishes images for affected products. Shared edits build both. Each preview has its own App request in the LRE. Renovate checks the tags every three hours and proposes patch updates for automatic merge after checks. Argo CD reconciles the new pins.

- [Kratix preview](https://kratix-docs.catstage.dev)
- [SKE preview](https://ske-docs.catstage.dev)

These addresses are public. Keep sensitive material out of the previews. Pages carry `noindex` and the preview workflow does not submit them to production search.

For the initial deployment, publish the docs images first. Verify the worker can pull both GHCR packages and check the tags in the workflow summary against the App pins before merging the LRE change. Each tag uses `v0.1.<workflow run number>`. If a run fails or is skipped, use the first successful tags. A manual run on main rebuilds both images.
