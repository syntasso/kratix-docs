# Destination

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/destination-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.cleanup` (string) cleanup can be set to either: - none (default): no cleanup after removing the destination - all: workplacements and statestore contents will be removed after removing the destination
- `spec.filepath` (object) The filepath mode to use when writing files to the destination.
- `spec.initWorkloads` (object) InitWorkloads controls whether Kratix writes initial placeholder files to the StateStore for this Destination
- `spec.path` (string, required) Path within StateStore to write documents, this will be appended to any specficed Spec.Path provided in the referenced StateStore. The Path structure will be: <StateStore.Spec.Path>/<Destination.Spec.Path>/ Kratix may create other subdirectories, depending on the Filepath.mode you select. To write to the root of the StateStore.Spec.Path, set Path to "." or "/". Defaults to the Destination name
- `spec.stateStoreRef` (object) Reference to the StateStore (GitStateStore or BucketStateStore) used to persist resources for this Destination
- `spec.strictMatchLabels` (boolean) By default, Kratix will schedule works without labels to all destinations (for promise dependencies) or to a random destination (for resource requests). If StrictMatchLabels is true, Kratix will only schedule works to this destination if it can be selected by the Promise's destinationSelectors. An empty label set on the work won't be scheduled to this destination, unless the destination label set is also empty
