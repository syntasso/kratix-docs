# WorkPlacement

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/workplacement-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.generation` (integer) Generation of the parent Work
- `spec.id` (string) Unique identifier for the workload group this WorkPlacement represents
- `spec.promiseName` (string) Name of the Promise that generated the parent Work
- `spec.resourceName` (string) Name of the Resource Request that generated the parent Work. Empty for Promise-level dependencies
- `spec.targetDestinationName` (string) Name of the Destination this WorkPlacement is assigned to
- `spec.workloads` (array) List of workloads to be written to the target Destination's StateStore
