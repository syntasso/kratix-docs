# PromiseRevision

Kratix · latest · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/promiserevision-v1alpha1.json) · [Release manifest](https://github.com/syntasso/kratix/releases/download/latest/kratix.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.promiseRef` (object, required) PromiseRef is the reference to the Promise this revision is based on.
- `spec.promiseSpec` (object, required) PromiseSpec is the Spec of the Promise this revision is based on.
- `spec.version` (string, required) Version is the version of the Promise this revision is based on.
