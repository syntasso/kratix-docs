---
description: Documentation for the Kratix State Store Custom Resources
title: State Stores
sidebar_label: State Stores
id: intro
---
# State Stores

The Kratix `StateStore` resources represent the different backing storage options
for Kratix to write to. Kratix supports both [Git State Store](./gitstatestore) for writing to Git repositories,
and [Bucket State Store](./bucketstatestore) for writing to S3-compatible buckets. When registering a
[Destination](../destinations/intro) you specify which `StateStore` it should
write to. Checkout the docs for the supported State Stores:

- [GitStateStore](./gitstatestore)
- [BucketState Stores](./bucketstatestore)

## Deleting a State Store

`spec.deletionPolicy` decides whether a State Store waits for its Destinations
before it is removed. It works the same for `GitStateStore` and
`BucketStateStore`.

- `orphan` (default): the State Store is removed straight away. Destinations
  that use it show `Ready=False` with reason `StateStoreNotFound`, and any files
  they wrote stay where they are.
- `waitForDestinations`: the State Store is removed only after every Destination
  that uses it with [`cleanup: all`](/main/reference/destinations/intro) has been deleted.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: BucketStateStore
metadata:
  name: default
spec:
  deletionPolicy: waitForDestinations
  ...
```

With `waitForDestinations`, Kratix adds the `kratix.io/wait-for-destinations`
finalizer to the State Store. When you delete it:

- Destinations with `cleanup: all` block the deletion. The State Store stays
  `Terminating` until they are all deleted, and its `DestinationsDeleted`
  condition lists them. See [Status and Events](/main/reference/statestore/status-events).
  Until you delete them, Kratix stops writing to them, and they show
  `Ready=False` with reason `StateStoreDeleting`.
- Destinations with `cleanup: none` do not block the deletion. Kratix stops
  writing to them, and they show `Ready=False` with reason `StateStoreDeleting`.

Deleting a State Store never deletes its Destinations. Delete them yourself.

<br />

:::info
Require a different type of `StateStore`? Get in touch with us at
[feedback@syntasso.io](mailto:feedback@syntasso.io?subject=Kratix%20Feedback)
or [open a GitHub Issue](https://github.com/syntasso/kratix/issues/new).
:::