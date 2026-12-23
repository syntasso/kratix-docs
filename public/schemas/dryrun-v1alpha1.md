# DryRun

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/dryrun-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.promiseRef` (object, required) PromiseRef is the name of the Promise.
- `spec.resource` (object, required) Resource is the spec to dry-run, in the shape expected by the Promise's resource API.
- `spec.resourceRequestRef` (object, required) ResourceRequestRef identifies the live ResourceRequest to diff against. When the referenced object is not found, the diff treats the request as new (all files added).
