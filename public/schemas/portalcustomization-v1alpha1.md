# PortalCustomization

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/portalcustomization-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske-portal-controller/v0.18.4/ske-portal-controller.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.portalType` (string, required) portalType is the portal *type* these customizations apply to (e.g. "backstage"). It names a type only, never a specific connection/instance; the connection is resolved from the SKEIntegration. A Promise may opt in with the kratix.io/portal-customization label alone, in which case the portal type is taken from this field.
- `spec.promise` (object) promise configures promise-level entities: its configure pipeline runs, in order, between the generate and writer stages of the promise-level pipeline.
- `spec.resource` (object) resource configures each resource-instance entity of a bound Promise: its configure pipeline runs, in order, between generate and writer of the resource-level pipeline.
