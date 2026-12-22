---
description: Documentation for the DryRun Custom Resource, which previews the output of a Resource Request before it is applied
title: Dry Run (Preview)
sidebar_label: Dry Run (Preview)
id: dry-run
---

# Dry Run

:::danger Preview feature. Do not use in production.

Dry Run is an early preview. It is **not** production ready, and we do not
recommend running it against a production platform.

- Everything on this page is subject to change, including the `DryRun` API,
the labels Kratix sets, and the format of the generated summary.
- Breaking changes may land in any release, with no migration path and no
deprecation period.
- This preview feature is available in SKE version `v0.55.0-rc1` onwards.

:::

:::tip Feedback wanted
We are actively looking for feedback. Tell us what works, what does not, and
what you would need before you would trust this in production: email
[feedback@syntasso.io](mailto:feedback@syntasso.io?subject=Kratix%20Dry%20Run%20Feedback)
or [open a GitHub Issue](https://github.com/syntasso/kratix/issues/new).
:::

A `DryRun` previews what a Resource Request would produce, without applying
anything to a real Destination. Kratix runs the Promise's Resource Workflows
against a proposed spec, labels and annotations, compares the output with what
the live Resource Request currently produces, and writes a summary of the difference.

Dry Run covers Resource Workflows only. It does not preview Promise Workflows.

## When to use it

- Reviewing a change to a Resource Request before applying it, for example in a
pull request, where you want to see the manifests that would change rather than
the request that changed.
- Previewing a Resource Request that does not exist yet, to see everything it
would create.

## Prerequisites

Dry Run needs three things that are not present by default.

### Enable the feature flag

Dry Run is off by default. Set
[`featureFlags.dryRun`](/main/reference/kratix-config/config#featureflags) in the
`kratix` ConfigMap and restart the controller manager:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: kratix
  namespace: kratix-platform-system
data:
  config: |
    featureFlags:
      dryRun: true
```

```bash
kubectl rollout restart deployment -n kratix-platform-system kratix-platform-controller-manager
```

While the flag is off, Kratix rejects every new `DryRun` with `dry run feature is
not supported`. Delete your `DryRun`s before turning the flag off: Kratix only
cleans up after a `DryRun` while the flag is on. A `DryRun` you delete while the
flag is off stays stuck, because nothing removes its `kratix.io/dry-run-cleanup`
finalizer. To free it, turn the flag back on, or remove that finalizer by hand.

### Create a dry-run Destination

Dry-run output is scheduled exclusively to Destinations labelled
`kratix.io/dry-run: "true"`. Create one:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Destination
metadata:
  name: dry-run
  labels:
    kratix.io/dry-run: "true"
spec:
  path: dry-run
  stateStoreRef:
    name: default
    kind: BucketStateStore
```

Use a Destination that no GitOps agent reconciles. Its contents are previews,
not desired state, and nothing should apply them to a cluster.

We recommend keeping one dry run destination and do not schedule any normal work to this destination.

Without a dry-run Destination, a `DryRun` is accepted but never completes.

### Declare dry run support on the Promise

Kratix sets `KRATIX_DRY_RUN=true` in a dry run, and it is up to the pipelines to
skip anything with side effects.

A Promise declares its pipelines are safe to dry run with
`spec.workflows.config.dryRun.supported`:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: redis
spec:
  workflows:
    config:
      dryRun:
        supported: true
```

Set it to `true` only when every Resource Workflow checks `KRATIX_DRY_RUN` and
makes no external changes, while still writing its normal output. It defaults to
`false`.

Kratix rejects a `DryRun` against a Promise version that does not support dry
runs. Support is part of the Promise spec, so it is recorded per
[Promise Revision](/main/reference/promises/promise-upgrade/promise-revisions):
an older version can support dry runs while the latest does not, or the other way
round.

### Choose where dry-run pipelines run (optional)

Dry-run pipelines run in the `DryRun`'s namespace by default. To run them
somewhere else, set `spec.workflows.config.dryRun.pipelineNamespace`:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: redis
spec:
  workflows:
    config:
      dryRun:
        supported: true
        pipelineNamespace: redis-dry-runs # dry-run pipelines run here
```

| `dryRun.pipelineNamespace` | Dry-run pipelines run in |
| --- | --- |
| Set | That namespace |
| Not set | The `DryRun`'s namespace |

The namespace must already exist, or Kratix rejects the Promise.

Dry-run pipelines get the same
[`rbac.permissions`](/main/reference/workflows#rbac-permissions) as the live
pipeline. A permission without `resourceNamespace` applies in the namespace the
pipeline runs in, so a separate dry-run namespace keeps dry runs away from the
Secrets and other objects in the live pipeline namespace. A permission with
`resourceNamespace` set, including `*` for all namespaces, applies to dry runs
too.

Dry-run configure and delete pipelines can also `get` the one live Resource
Request they preview, in that request's namespace. Kratix grants this so the
pipelines see the live request's metadata.

## API

:::warning Breaking change to `spec.resource`

If your manifests put the request's spec directly under `spec.resource`, move
it to `spec.resource.spec`. Kratix no longer accepts the old format.

Before upgrading, keep Dry Run enabled, delete the old `DryRun` objects and wait
for Kratix to finish cleaning them up. **Do not delete the live Resource
Requests.** After upgrading, recreate the `DryRun` objects using the new format.

:::

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: DryRun
metadata:
  name: preview-my-redis
  namespace: default
spec:
  promiseRef:
    name: redis
  resourceRequestRef:
    name: my-redis
    namespace: default
  resource:
    spec:
      size: large
```

| Field | Required | Description |
| --- | --- | --- |
| `spec.promiseRef.name` | Yes | The Promise whose Resource Workflows to run. |
| `spec.promiseRef.version` | No | The Promise version to run. Defaults to `latest`. See [Choosing a Promise version](#choosing-a-promise-version). |
| `spec.resourceRequestRef.name` | Yes | The live Resource Request to diff against. It does not have to exist; see [Previewing a Resource Request that does not exist yet](#previewing-a-resource-request-that-does-not-exist-yet). |
| `spec.resourceRequestRef.namespace` | No | Namespace of the live Resource Request. Defaults to the `DryRun`'s own namespace. |
| `spec.resource` | Yes | The proposed Resource Request. Include only `spec` and, optionally, `metadata`. |
| `spec.resource.spec` | Yes | The complete proposed spec, in the shape expected by the Promise's Resource API. |
| `spec.resource.metadata` | No | Only `labels` and `annotations` are supported. Set the request's name and namespace in `spec.resourceRequestRef`. |
| `spec.resource.metadata.labels` | No | Request labels to add or replace, as a map of strings to strings. |
| `spec.resource.metadata.annotations` | No | Request annotations to add or replace, as a map of strings to strings. |

`spec.promiseRef` and `spec.resource.metadata` cannot be changed after the
`DryRun` is created. Create a new `DryRun` to preview different metadata.

Kratix puts the proposed labels and annotations directly on the temporary
Resource Request. They must be valid Kubernetes labels and annotations.
The live request is unchanged.

## Behaviour

When you create a `DryRun`, Kratix:

1. Picks the Promise version to run and records it in `status.promiseVersion`.
2. Creates a Resource Binding that pins the dry run's Resource Request to that
version, then creates an ephemeral Resource Request named
`kratix-dry-run-<dry-run-name>-<hash>`, carrying `spec.resource.spec` as its spec and
labelled `kratix.io/dry-run: "true"` and `kratix.io/dry-run-owner: <dry-run-name>`.
Both are created in the
[dry-run pipeline namespace](#choose-where-dry-run-pipelines-run-optional). The
request appears in `kubectl get` output alongside real requests for that Promise.
3. Runs the Promise's Resource Workflows for that request in the dry-run pipeline
namespace, with `KRATIX_DRY_RUN=true` set in every pipeline container.
4. Labels the resulting Work `kratix.io/dry-run: "true"` and schedules it to the
dry-run Destination.
5. Compares the dry-run output against the live Resource Request's current Work,
pipeline by pipeline, and writes the summary to the dry-run Destination as
`kratix-dry-run-summary.md`.
6. Sets `Completed` on the `DryRun` status.

The ephemeral Resource Request is not reconciled onto any real Destination, and
Kratix will not update the statuses of the real Resource Request.

### Inspect the temporary request

For the Redis example above, run the following in the dry-run pipeline
namespace. Replace `redis` with the resource type exposed by your Promise.

```bash
kubectl get redis -l kratix.io/dry-run-owner=preview-my-redis,kratix.io/dry-run-owner-namespace=default -o yaml
```

Look under `metadata.labels` and `metadata.annotations` on the temporary
request. It contains the proposed values and Kratix's own metadata.
Kratix merges in any other live labels and annotations only when preparing
the pipeline input.

### What pipelines see

In `/kratix/input/object.yaml`, pipelines see the name and namespace from
`spec.resourceRequestRef` and the complete spec from `spec.resource.spec`.
Kratix replaces the spec rather than merging it with the live spec.

- **Existing request:** Kratix starts with the live request's labels and
annotations. Keys in `spec.resource.metadata` override matching keys and add
new ones. Omitted keys keep their live values.
- **New request:** Pipelines see the proposed labels and annotations alongside
the labels Kratix sets for the dry run.

Labels and annotations on the `DryRun` itself are not inherited. Proposed
metadata cannot change which request Kratix looks up or override these labels:

- `kratix.io/promise-name`
- `kratix.io/dry-run`
- `kratix.io/dry-run-owner`
- `kratix.io/dry-run-owner-namespace`

Kratix also ignores proposed reconciliation controls such as `kratix.io/paused`,
`kratix.io/manual-reconciliation` and `kratix.io/workflow-suspended`, and
reserves its tracing and live request lookup annotations.

To preview a metadata-only change, copy the live spec into `spec.resource.spec`
and supply the proposed labels or annotations. The dry run executes the
configure workflow. On the live request, only a spec change triggers that
workflow automatically. Changing ordinary labels or annotations alone does
not. You can still
[request a manual run](/main/reference/resources/reconciliation-labels#manual-reconciliation).

Editing a completed `DryRun` does not start another dry run. Create a new
`DryRun` instead.

### Deleting a DryRun

Deleting a `DryRun` removes:

- the ephemeral Resource Request, and with it its Jobs and Works
- its Resource Binding
- its summary
- the Role and RoleBinding that let its pipelines read the live Resource Request

The `DryRun` is removed once all of them are gone.

ServiceAccounts, Roles, ClusterRoles and other objects that a Promise version's
pipelines share stay until that Promise version is cleaned up, as they do for
live pipelines.

Deleting the ephemeral Resource Request runs the Promise's Resource delete
workflow, if it has one. It runs in dry-run mode, with `KRATIX_DRY_RUN=true` set,
so a Promise that supports dry runs must make its delete pipelines skip
anything with side effects too.

If the delete workflow fails, the `DryRun` waits for it and is not removed. To
get out of this, either:

- fix the problem, then re-run the delete workflow by labelling the ephemeral
Resource Request for a
[manual reconciliation](/main/reference/resources/reconciliation-labels#manual-reconciliation):

```bash
kubectl label <resource-kind> <ephemeral-request-name> \
  --namespace <dry-run-pipeline-namespace> \
  kratix.io/manual-reconciliation=true
```

- or remove the finalizers from the ephemeral Resource Request by hand:

```bash
kubectl patch <resource-kind> <ephemeral-request-name> \
  --namespace <dry-run-pipeline-namespace> \
  --type merge --patch '{"metadata":{"finalizers":null}}'
```

Removing the finalizers by hand skips Kratix's cleanup of that request, so check
for Jobs and Works it leaves behind.

### Choosing a Promise version

By default a `DryRun` runs against the latest version of the Promise. Set
`spec.promiseRef.version` to run against another
[Promise Revision](/main/reference/promises/promise-upgrade/promise-revisions),
for example to preview a Resource Request that is still on an older version:

```yaml
spec:
  promiseRef:
    name: redis
    version: v1.0.0
```

Kratix rejects a `DryRun` whose version does not exist.

`status.promiseVersion` records the exact version the run uses. When
`spec.promiseRef.version` is `latest`, Kratix resolves it once, when the run
starts, so upgrading the Promise during a run does not change the version it
previews.

### Status

`status.conditions` reports the outcome:

| Condition | Status | Reason | Meaning |
| --- | --- | --- | --- |
| `Completed` | `True` | `SummaryWritten` | The run finished and the summary was written. |
| `Completed` | `False` | `PipelineFailed` | The dry run failed. Check `message` for details, including invalid request metadata or pipeline errors. |
| `ComponentsSucceeded` | `True` or `False` | | Compound Promises only. See [Compound Promises](#compound-promises). |

An absent `Completed` condition means the run has not finished.

### Reading the summary

The summary is a file on the dry-run Destination, so you can read it from the
state store like any other Kratix output.

The summary opens with a per-pipeline count, then shows added files in full and
modified files as a unified diff:

```markdown
# Kratix Dry Run Summary

## Pipeline: `redis-configure`

**1 added · 1 modified · 0 removed**
```

### Compound Promises

When a Promise's workflow emits Resource Requests for other Promises, a preview
of the parent alone would show only that the component requests changed, not what
those components would then do.

For Kratix to follow the chain, the parent's workflow must label each component
request it emits with `kratix.io/parent-resource-name`. That label is the whole
contract: Kratix has no other way to tell a component Resource Request apart from
an ordinary workload in the pipeline's output. Kratix raises a child `DryRun` for
each labelled request and folds their summaries into the parent's. Each child
previews the spec, labels and annotations the parent's workflow emitted for
that component.

If the parent's workflow emits different labels or annotations for the same
component during the dry run, Kratix cannot update the child's
immutable metadata. The parent reports `Completed: False`. Create a new parent
`DryRun` to preview the changed component.

`status.components` reports one entry per component, each with `promise`,
`request`, `namespace`, `dryRun`, `phase` (`Pending`, `Succeeded` or `Failed`)
and, on failure, `message`.

Gate on `ComponentsSucceeded`, not on `Completed`. A compound run whose component
failed still writes a partial summary and still reports `Completed: True`,
because a partial preview is worth reading. `ComponentsSucceeded` is what
distinguishes "the run finished" from "the preview is complete".

Kratix raises a child `DryRun` only when the component Promise's latest version
supports dry runs. Otherwise it creates no child: the component appears in
`status.components` as `Failed`, the summary says why, and `ComponentsSucceeded`
is `False`.

A compound run waits up to 10 minutes for its components. After that it writes a
partial summary rather than waiting indefinitely, because a component whose
pipeline crash-loops never reports a condition at all.

## Examples

### Previewing a change to an existing Resource Request

This `DryRun` previews resizing `my-redis` from `small` to `large` and passes
the pull request number and commit to the pipelines:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: DryRun
metadata:
  name: preview-my-redis-resize
  namespace: default
spec:
  promiseRef:
    name: redis
  resourceRequestRef:
    name: my-redis
    namespace: default
  resource:
    metadata:
      labels:
        ci.example.com/pull-request: "42"
      annotations:
        ci.example.com/commit: "a1b2c3d"
    spec:
      size: large
```

### Previewing a Resource Request that does not exist yet

Name the request you are about to create. Nothing exists to diff against, so
every file reads as added:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: DryRun
metadata:
  name: preview-new-redis
  namespace: default
spec:
  promiseRef:
    name: redis
  resourceRequestRef:
    name: not-created-yet
    namespace: default
  resource:
    metadata:
      labels:
        team: payments
    spec:
      size: small
```

Naming the intended request matters even though it does not exist. Pipelines that
derive names from the request's metadata, which is how compound Promises name
their component requests, produce the names they would really produce rather than
names based on the ephemeral request.

## Related documentation

- [Kratix Config](/main/reference/kratix-config/config): the `featureFlags.dryRun`
setting.
- [Destinations](/main/reference/destinations/intro): destination selectors and
filepath modes.
- [Resource Workflows](/main/reference/resources/workflows): the pipelines a dry
run executes.
