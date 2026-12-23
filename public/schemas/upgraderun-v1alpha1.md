# UpgradeRun

SKE · Next (unreleased) · `platform.syntasso.io/v1alpha1`

[JSON Schema](/schemas/upgraderun-v1alpha1.json) · [Release manifest](https://s3.eu-west-2.amazonaws.com/syntasso-enterprise-releases/ske/v0.69.0/ske-distribution.yaml)

Generated from the served CRD. Kubernetes admission rules still apply.

## Top-level spec fields

- `spec.suspend` (boolean) suspend pauses execution of this UpgradeRun when set to true. Defaults to false. Can be toggled to pause/resume an in-progress run. The controller also sets it when superseding this run with a newer one. Clearing it then does not resume the run: it is terminal, and status.supersededBy names what took over.
- `spec.upgradePlanRef` (object, required) upgradePlanRef references the UpgradePlan this run is executing. It is immutable after the UpgradeRun is created.
