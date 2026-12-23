# Kratix

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/kratix-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske-operator/v0.41.0/ske-operator-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.attribution` (object) Attribution configures how SKE records who made changes on the platform.
- `spec.deploymentConfig` (object) DeploymentConfig is the deployment configuration for Kratix.
- `spec.featureFlags` (object) FeatureFlags opts in to Kratix features that are off by default.
- `spec.platformManagerDeploymentConfig` (object) PlatformManagerDeploymentConfig is the deployment configuration for the SKE Platform Manager.
- `spec.tlsConfig` (object) TLSConfig is the configuration for TLS on the deployed SKE
- `spec.version` (string) Version is the version of the Kratix platform to deploy, and corresponds to the version in the object path in the S3 bucket.
- `spec.webhookConfig` (object) WebhookConfig is the configuration for the Kratix platform webhooks
