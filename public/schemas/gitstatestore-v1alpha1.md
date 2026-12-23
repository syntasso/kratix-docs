# GitStateStore

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/gitstatestore-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.authMethod` (string) Authentication method used to access the StateStore. Default to basicAuth; options are basicAuth, ssh, and githubApp.
- `spec.branch` (string) Branch of the git repository; default to main.
- `spec.delivery` (object) Delivery selects how documents reach this StateStore.
- `spec.gitAuthor` (object) Git author name and email used to commit this git state store; name defaults to 'kratix'
- `spec.insecure` (boolean) Toggle to turn off or on TLS verification when connecting to the repository. Only applies to HTTPS connections. Defaults to true when unset.
- `spec.path` (string) Path within the StateStore to write documents. This path should be allocated to Kratix as it will create, update, and delete files within this path. Path structure begins with provided path and ends with namespaced destination name: <StateStore.Spec.Path>/<Destination.Spec.Path>/<Destination.Metadata.Namespace>/<Destination.Metadata.Name>/
- `spec.secretRef` (object) SecretRef specifies the Secret containing authentication credentials
- `spec.url` (string) URL of the git repository.
