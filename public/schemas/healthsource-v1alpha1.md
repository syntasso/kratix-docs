# HealthSource

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/healthsource-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.bucket` (object, required) bucket describes the object store health records are read from.
- `spec.path` (string) path is the prefix within the bucket to read, matching the path the health agents writing here are configured with. Everything below it is read recursively, so the prefix may hold a directory per destination or health record files directly. Keep the prefix tight. The reader can only discover that a key is not a health record by fetching it, so a prefix that also covers unrelated objects costs a fetch per unrelated object each time one of them changes.
- `spec.pollInterval` (string) pollInterval is how often the source is listed. A pointer because encoding/json ignores omitempty on a struct: a non-pointer serialises unset as "0s", which the floor below rejects, so the default could never apply for a typed client.
