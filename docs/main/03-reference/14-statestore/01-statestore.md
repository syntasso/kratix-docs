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

`spec.deletionPolicy` decides what happens to the Destinations that use a State
Store when you delete it. It works the same for `GitStateStore` and
`BucketStateStore`.

- `orphan` (default): the State Store is removed straight away. Its Destinations
  and their files are left behind. The Destinations show `Ready=False` with
  reason `StateStoreNotFound`, and Kratix writes nothing more for them.
- `waitForDestinations`: the State Store waits until every Destination that uses
  it with [`cleanup: all`](/main/reference/destinations/intro) has been deleted. Those
  Destinations can then remove their files from the State Store before it goes.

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

1. The State Store stays `Terminating`. Its `DestinationsDeleted` condition lists
   the Destinations it is waiting for. See
   [Status and Events](/main/reference/statestore/status-events).
1. Destinations with `cleanup: none` do not hold it up, as they never remove
   files.
1. Destinations that are not being deleted stop writing to the State Store. They
   show `Ready=False` with reason `StateStoreDeleting`.
1. When you delete a Destination with `cleanup: all`, it removes its files and
   its WorkPlacements through the State Store as usual.
1. Once no Destination with `cleanup: all` uses it, the State Store is removed.

Deleting a State Store never deletes its Destinations. Delete them yourself.

:::tip
If the State Store cannot finish waiting, for example because a Destination
cannot reach it to remove its files, set `spec.deletionPolicy` to `orphan`. The
State Store is then removed straight away, and any files left behind must be
deleted by hand.
:::

<br />

:::info
Require a different type of `StateStore`? Get in touch with us at
[feedback@syntasso.io](mailto:feedback@syntasso.io?subject=Kratix%20Feedback)
or [open a GitHub Issue](https://github.com/syntasso/kratix/issues/new).
:::