# ResourceBinding

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/resourcebinding-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.promiseRef` (object, required) Reference to the Promise that this binding tracks
- `spec.resourceRef` (object, required) Reference to the Resource Request that this binding tracks
- `spec.version` (string, required) Version is the version of the Promise that this ResourceRequest was last reconciled with.
