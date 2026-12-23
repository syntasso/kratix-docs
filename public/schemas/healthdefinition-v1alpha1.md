# HealthDefinition

SKE · Next (unreleased) · `platform.kratix.io/v1alpha1`

[JSON Schema](/schemas/healthdefinition-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/k8s-health-agent/v0.16.12/k8s-health-agent.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.input` (string) 
- `spec.promiseRef` (object, required) Name of the promise
- `spec.promiseVersion` (string) Version of the Promise this HealthDefinition checks.
- `spec.resourceRef` (object) 
- `spec.schedule` (string, required) 
- `spec.workflow` (object) 
