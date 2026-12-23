# SKEIntegration

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/skeintegration-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske-operator/v0.41.0/ske-operator-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.cortex` (object) cortex configures the cortex integration.
- `spec.deploymentConfig` (object) 
- `spec.gui` (object) gui configures the SKE GUI, for type: gui. An unset field keeps the GUI's default.
- `spec.portals` (array) Portals declares the portal connections this integration exposes, for type: portal-controller.
- `spec.type` (string, required) The type of integration to deploy.
- `spec.version` (string, required) The version of the integration to deploy.
