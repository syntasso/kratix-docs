# UpgradePlan

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/upgradeplan-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.promiseRef` (object, required) promiseRef references the Promise whose resources will be upgraded.
- `spec.rolloutGroups` (array, required) rolloutGroups define ordered groups of resources to upgrade. Groups are processed sequentially; each group must complete before the next begins.
- `spec.upgradeExecutionPolicy` (object) upgradeExecutionPolicy controls when the upgrade executes. When omitted, no UpgradeRun is created automatically.
- `spec.upgradePath` (object, required) upgradePath defines the version transition this plan covers.
