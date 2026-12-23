# Promise

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/promise-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.api` (object) API an application developers will use to request a Resource from this Promise. Must be a valid kubernetes custom resource definition.
- `spec.dependencies` (array) A collection of prerequisites that enable the creation of a Resource.
- `spec.destinationSelectors` (array) A list of key and value pairs (labels) used for scheduling.
- `spec.requiredPromises` (array) A list of Promises that are required by this Promise. All required Promises must be present and available for this promise to be made available.
- `spec.workflows` (object) A list of pipelines to be executed at different stages of the Promise lifecycle.
