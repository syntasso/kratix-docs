# BucketStateStore

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/bucketstatestore-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.authMethod` (string) Authentication method used to access the StateStore. Default to accessKey; options are accessKey and IAM.
- `spec.bucketName` (string, required) Name of the bucket; required field.
- `spec.delivery` (object) Delivery selects how documents reach this StateStore.
- `spec.endpoint` (string, required) Endpoint to access the bucket. Required field.
- `spec.insecure` (boolean) Toggle to turn off or on SSL verification when connecting to the bucket.
- `spec.path` (string) Path within the StateStore to write documents. This path should be allocated to Kratix as it will create, update, and delete files within this path. Path structure begins with provided path and ends with namespaced destination name: <StateStore.Spec.Path>/<Destination.Spec.Path>/<Destination.Metadata.Namespace>/<Destination.Metadata.Name>/
- `spec.secretRef` (object) SecretRef specifies the Secret containing authentication credentials
- `spec.useDualStack` (boolean) Toggle to use AWS S3 dual-stack (IPv4/IPv6) endpoints. Only has an effect on Amazon S3 endpoints; ignored by other S3-compatible providers. Defaults to false, meaning the endpoint is used exactly as configured.
