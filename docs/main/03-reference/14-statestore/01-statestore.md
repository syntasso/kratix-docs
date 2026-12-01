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

Destinations write files to a State Store. If you delete a State Store while
Destinations still use it, Kratix can no longer update or remove those files.
They stay in the Git repository or bucket, and the Destinations are left
pointing at a State Store that no longer exists.

To make sure nothing is left behind, set
[`cleanup: all`](/main/reference/destinations/intro) on every Destination that
uses the State Store. Kratix then removes the State Store only after all of
those Destinations have been deleted, and each one removes its files on the
way out. This works the same for `GitStateStore` and `BucketStateStore`.

Deleting a State Store never deletes its Destinations. Kratix makes the
State Store wait using the `kratix.io/wait-for-destinations` finalizer.

While the State Store waits:

- It stays `Terminating`, and its `DestinationsDeleted` condition lists the
  Destinations it is waiting for. See [Status and Events](/main/reference/statestore/status-events).
- Kratix stops writing to its Destinations, and they show `Ready=False` with
  reason `StateStoreDeleting`.

Destinations with `cleanup: none` (the default) do not block the deletion.
Their files stay in the State Store after it is removed.

If a State Store is already gone and Destinations still use it, either create
it again with the same name, or remove the files from the Git repository or
bucket yourself and then delete those Destinations.

<br />

:::info
Require a different type of `StateStore`? Get in touch with us at
[feedback@syntasso.io](mailto:feedback@syntasso.io?subject=Kratix%20Feedback)
or [open a GitHub Issue](https://github.com/syntasso/kratix/issues/new).
:::