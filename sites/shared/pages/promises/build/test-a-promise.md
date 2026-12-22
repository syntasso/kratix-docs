---
title: "Test a Promise"
owner: null
status: placeholder
sources:
  - docs/ske/04-build-and-evolve-promises/01-overview.mdx
  - docs/main/03-reference/21-dry-run.md
---

## Preview with dry runs

Before you promote a database Promise, check how it handles a change to an existing request.

For example, suppose the Promise generates a PersistentVolumeClaim. Preview an increase from `10Gi` to `20Gi` in the requested storage. In the dry-run summary, check that `spec.resources.requests.storage` changes to `20Gi` and that the storage class stays the same.

[Write your first Promise](./write-your-first-promise.md)

<!-- SKE -->
## Promise Testing Framework

Use the [kratix test CLI](../../reference/kratix-test-cli.md) to test the pipeline with the same request before you promote it.
<!-- /SKE -->

## Review an AI-written Promise
