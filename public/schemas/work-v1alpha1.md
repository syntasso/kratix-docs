# Work

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/work-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.lastExecutionTimestamp` (string) Timestamp of the creation of this work
- `spec.promiseName` (string) Name of the Promise that generated this Work
- `spec.resourceName` (string) Name of the Resource Request that generated this Work. Empty for Promise-level dependencies
- `spec.workloadGroups` (array) Groups of workloads to be scheduled to Destinations. Each group can target different Destinations via label selectors
