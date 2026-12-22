---
title: Workflows
sidebar_position: 12
sidebar_label: Workflows
description: Learn more about conventions in workflows
id: workflows
---

A [Kratix Promise](./promises/intro) can be configured with a series of **workflows**
for both Promises and Resources, defined within the Promise `workflows` field.

Within the workflows, Promise writers can define a series of actions that will be executed
when certain conditions are met in the system.

## Summary

The supported workflows are summarised in the table below. See the other sections on this
page for details.

|                        | Trigger(s)                                                                       | Supported Pipelines         |
|------------------------|----------------------------------------------------------------------------------|-----------------------------|
| **Promise Configure**  | The Promise is created, updated, or reconciled                                   | Multiple, executed serially |
| **Promise Delete**     | The Promise is deleted                                                           | Single                      |
| **Resource Configure** | The Resource is created, updated or reconciled, or the parent Promise is updated | Multiple, executed serially |
| **Resource Delete**    | The Resource is deleted                                                          | Single                      |

An example of how `workflows` are defined within the Promise is shown below.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  ...
spec:
  ...
  workflows:
    config:
      reconciliationInterval: 30m # Optional. How often workflows re-run.
      dryRun:
        supported: true # Optional. Whether the Resource workflows are safe to dry run.
        pipelineNamespace: dry-runs # Optional. Where dry-run Resource workflows run.
    resource:
      configure:
        - # Pipeline definitions (multiple)
      delete:
        - # Pipeline definition (single)
    promise:
      configure:
        - # Pipeline definitions (multiple)
      delete:
        - # Pipeline definition (single)
```

A particular workflow (e.g. `resource.configure`) is an array of Kratix Pipeline objects
that will be executed in order.

See the [Pipelines](#pipelines) section to learn how to define a Pipeline.

## Reconciliation interval

Kratix re-runs Configure workflows periodically, even when nothing has changed. By default this uses the platform-wide
[`reconciliationInterval`](/main/reference/kratix-config/config#reconciliationinterval-default-10h)
(10h). A Promise author can override it under `spec.workflows.config`:

```yaml
spec:
  workflows:
    config:
      reconciliationInterval: 30m
```

The value is a string in [Go time.ParseDuration format](https://golang.org/pkg/time/#ParseDuration) of at least `1m`; zero, negative, and sub-minute values
are rejected. It applies to the Promise's own workflow and to every Resource request. 
When unset, Kratix falls back to the platform-wide interval, then to the 10h default.

The interval is read from the [Promise Revision](/main/reference/promises/promise-upgrade/promise-revisions) associated with the Promise. To override it on an existing revision, see [Overriding the reconciliation interval](/main/reference/promises/promise-upgrade/promise-revisions#overriding-the-reconciliation-interval).

## Dry run support

`spec.workflows.config.dryRun.supported` declares that the Promise's Resource
workflows check `KRATIX_DRY_RUN` and make no external changes during a
[Dry Run](/main/reference/dry-run). It defaults to `false`, and Kratix rejects a
Dry Run against a Promise version that does not set it.

`spec.workflows.config.dryRun.pipelineNamespace` sets the namespace dry-run
Resource workflows run in. When it is not set, they run in the `DryRun`'s
namespace. The namespace must exist, or Kratix rejects the Promise. See
[Choose where dry-run pipelines run](/main/reference/dry-run#choose-where-dry-run-pipelines-run-optional).

## Pipelines

A Kratix `Pipeline` kind is a simple wrapper around a Kubernetes Pod.

Pipelines will automatically mount the necessary [Kratix Volumes](#volumes) and set
[Environment Variables](#environment-variables) for the provided containers.

Any `labels` and `annotations` provided in the Pipeline spec will be passed
through to the underlying Pod spec.

An example Pipeline is shown below.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Pipeline
metadata:
  name: # Name (must be unique within the Promise)
  labels: # Labels (optional)
  annotations: # Annotations (optional)
spec:
  jobOptions:
    # Number of times Kubernetes retries a failing workflow Job before marking it failed.
    backoffLimit: 4
    # Number of seconds Kubernetes retains the Job after it finishes.
    ttlSecondsAfterFinished: 600
  nodeSelector: # Optional; node labels for scheduling the pipeline Job Pod
    disk: ssd
  tolerations: # Optional; tolerations for scheduling on tainted nodes
    - key: "dedicated"
      operator: "Equal"
      value: "workflows"
      effect: "NoSchedule"
  restartPolicy: OnFailure # Optional; restart policy for the pipeline Job Pod. Defaults to OnFailure
  volumes:
    - name: myvolume # Volume definitions, in addition to `/kratix` volumes (optional)
  containers:
    - name: mycontainer # Container name (must be unique within the Pipeline)
      image: registry.example.com/myorg/myimage:latest # Container image to run
      # Supported fields passed through to underlying Pod spec (all optional):
      command: [ "echo" ]
      args: [ "Hello, World!" ]
      env:
      - name: MY_ENV_VAR # Static environment variable
        value: my-value
      envFrom:
      - configMapRef:
          name: my-configmap # Reference to a ConfigMap to load env vars from
      resources:
        claims:
        - name: myclaim # Resource claim to use for the container
          request: myclaim-request # Request for the resource claim
        requests: # Resource requests for the container
          memory: "64Mi" # Memory request
          cpu: "250m" # CPU request
        limits: # Resource limits for the container
          memory: "128Mi" # Memory limit
          cpu: "500m" # CPU limit
      volumeMounts:
      - name: myvolume # Volume mount definitions, in addition to `/kratix` volumes
        mountPath: /path/in/container # Path in the container to mount the volume
      imagePullPolicy: IfNotPresent # Either Always, IfNotPresent or Never
      securityContext: # Optional. Can be configured directly or via kratix config
        runAsNonRoot: false
  imagePullSecrets:
  - name: my-secret
```

Refer to the [Kubernetes Pod Spec
documentation](https://kubernetes.io/docs/reference/kubernetes-api/workload-resources/pod-v1/#PodSpec)
for more information on the fields above.

:::note


Not all fields from the Pod spec are supported. We will add support for more fields in
the future.

:::

### Job Lifecycle

Kratix runs each Pipeline as a [Kubernetes Job](https://kubernetes.io/docs/concepts/workloads/controllers/job/).
You can configure these Jobs with the [`kratix` ConfigMap](/main/reference/kratix-config/config)
or in each Pipeline:

* `numberOfJobsToKeep` in the ConfigMap sets how many finished Jobs to keep for
  each Pipeline of each Promise or resource request. Succeeded and failed Jobs
  both count. It does not remove Jobs because of their age.
* `defaultBackoffLimit` in the ConfigMap sets the default retry limit. A Pipeline
  can override it with `spec.jobOptions.backoffLimit`.
* `defaultTTLSecondsAfterFinished` in the ConfigMap sets how long Kubernetes
  retains a finished Job and its Pods. A Pipeline can override it with
  `spec.jobOptions.ttlSecondsAfterFinished`. The minimum is 120 seconds, and values below it will write a warning to the controller logs and cause Kratix to use 120 seconds. If no TTL is set, Kubernetes does not
  automatically delete the Job.

You can also control the [restart
policy](https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-policy)
of the pipeline Job Pod by setting `restartPolicy` in the Pipeline spec. This
defaults to `OnFailure`.

#### Common Job signals

These are typical symptoms when workflows are running as Jobs:
- Pod `STATUS` shows `CrashLoopBackOff`: a container in the Pipeline is exiting
  with a non-zero status and Kubernetes is retrying it up to `backoffLimit`.
  Example:
  ```shell-session
  kubectl -n kratix-platform-system get pods
  NAME                                    READY   STATUS             RESTARTS   AGE
  workflow-abc123-9wq5k                   0/1     CrashLoopBackOff   3          4m
  ```
- Job completes with `0/1` and the workflow is marked failed: retries were
  exhausted and the Job hit `backoffLimit`. Example:
  ```shell-session
  kubectl -n kratix-platform-system get jobs
  NAME                  COMPLETIONS   DURATION   AGE
  workflow-abc123       0/1           2m12s      6m
  ```
  ```shell-session
  kubectl -n kratix-platform-system describe job workflow-abc123
  ...
  BackoffLimitExceeded
  ```
- Pod `STATUS` shows `ErrImagePull` or `ImagePullBackOff`: Kubernetes cannot
  pull the image, often due to missing `imagePullSecrets` or registry access
  issues. Example:
  ```shell-session
  kubectl -n kratix-platform-system get pods
  NAME                                    READY   STATUS             RESTARTS   AGE
  workflow-abc123-9wq5k                   0/1     ErrImagePull       0          2m
  ```

### Workflow Control

A Pipeline can output an optional file to control its own execution:

```text
/kratix/metadata/workflow-control.yaml
```

The supported schema is:

```yaml
retryAfter: 10m
suspend: true | false
message: "optional reason"
```

When a Pipeline writes `suspend: true`, Kratix:

- adds `kratix.io/workflow-suspended: "true"` to the Promise or Resource request
- marks the current pipeline as `Suspended` in `status.kratix.workflows.pipelines`
- stores the optional message on that pipeline entry
- stops executing later Pipelines in the workflow

#### Configure Workflow specifics

Suspending a Pipeline will not stop the execution of later stages in the same Pipeline. If you want to guarantee that no other stage is executed, you can either:

1. Have the suspend as the last stage in the Pipeline.
1. Have the suspend stage as the only stage in the Pipeline.
1. Ensure that every stage checks for the workflow-control file.


#### Delete Workflow specifics

While a Delete Pipeline can also write `suspend: true`, because it has only
a single Pipeline the "starting from the suspended Pipeline" means Kratix
re-runs that same Pipeline.

While a Delete Pipeline is suspended, the Works it would otherwise clean up
are **not deleted** — the Promise or Resource request stays in a 
`DeleteWorkflowSuspended` state until the label is removed and the Pipeline
completes without suspending again.


#### Resuming a suspended pipeline

When `kratix.io/workflow-suspended` is removed, Kratix starts from the suspended
Pipeline.

When a Pipeline writes `retryAfter`, Kratix will treat the current pipeline as
suspended. It will also:

- re-execute the suspended pipeline after `retryAfter`
- increment the retry `attempts` for that pipeline

If the re-executed Pipeline writes a new `retryAfter`, Kratix will schedule another
retry from that Pipeline.

If the re-executed Pipeline does not write `retryAfter`, the retry loop stops
and Kratix continues with the next Pipeline in the workflow.

When both `retryAfter` and `suspend` are present, `retryAfter` takes precedence.
This is true whether `suspend` is `true` or `false`.

Kratix can trigger a new reconciliation from the start of the pipeline
while the workflow is suspended. This applies when:

- `kratix.io/manual-reconciliation: "true"` is added
- the reconciliation interval is reached
- the Promise or Resource request is updated
- a previously paused Promise or Resource is unpaused

This applies to both Promise and Resource Configure workflows.

### Role-based Access Control (RBAC)

Each pipeline runs with its own service account and a default set of restrictive
RBAC permissions, enumerated in [Default Permissions](#default-permissions)
below. By default the service account is automatically created by
Kratix and the name is deterministic. You have three options for providing
additional [RBAC
permissions](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) to
the pipeline:
- Specify additional [RBAC permissions](#rbac-permissions) in your pipeline spec.
  Kratix will automatically create the required Role/ClusterRole and
  RoleBinding/ClusterRoleBinding
- Use the [default service account](#service-account) Kratix creates and
  manually create the Role/ClusterRole and RoleBinding/ClusterRoleBinding
- Specify a [custom service account](#custom-service-account) in your pipeline
  spec, and manage the lifecycle of the service account yourself, including
  creating the required Role/ClusterRole and RoleBinding/ClusterRoleBinding


:::note

By default, a resource request pipeline runs in the same namespace as the resource request,
and Promise pipelines run in the `kratix-platform-system` namespace. See
[Workflows namespace](#workflows-namespace) to change this.

:::

#### Default Permissions

Alongside the [service account](#service-account), Kratix creates the RBAC objects a
pipeline needs to write back `Work` objects and to update the Resource it is reconciling.
These objects reuse the service account's name, so you can predict their names if you need
to audit them or create your own. That name is
`<promise-name>-<workflow-type>-<workflow-action>-<pipeline-name>`.

The examples below are for a Promise named `env` publishing an `envs.example.org` Resource
API.

**Promise workflows** get a `ClusterRole` and `ClusterRoleBinding` named after the
pipeline, for example `env-promise-configure-tf-workspace`. `Promise` and `Work` are
cluster-scoped, so a namespaced `Role` cannot grant this access:

```yaml
rules:
- apiGroups: [platform.kratix.io]
  resources: [promises, promises/status, works]
  verbs: [get, list, update, create, patch]
```

**Resource workflows** get a `Role` and `RoleBinding` in the pipeline's namespace:

```yaml
rules:
- apiGroups: [example.org]           # the Promise's own API group
  resources: [envs, envs/status]
  verbs: [get, list, update, create, patch]
- apiGroups: [platform.kratix.io]
  resources: [works]
  verbs: ["*"]
```

If the Promise sets [`pipelineNamespace` or `resource.pipelineNamespace`](#workflows-namespace),
or the Kratix Config sets the platform-wide `workflows.resourcePipelineNamespace`, its Resource
workflows run in a different namespace from the resource request. The permission
then crosses a namespace boundary, so Kratix also creates a `ClusterRole` and `ClusterRoleBinding` containing the
first rule above, named with the requesting namespace appended, following this format: 
`<promise name>-resource-configure-<pipeline name>-<namespace>`.

**Resource workflows of a versioned Promise** get a separate set of these objects for each promise version. This keeps the permissions of one version's pipelines apart from another's. Their names end in a five-character hash of the promise version, for example`env-resource-configure-instance-3f9a1`. 

Each of these objects carries the label `kratix.io/promise-name: <promise-name>`, and all of
them are deleted when the Promise is deleted. The objects of Resource workflows also carry
`kratix.io/promise-version: <version>`, set to `not-set` when the Promise has no version. A
version's objects are deleted once its
[Promise Revision](/main/reference/promises/promise-upgrade/promise-revisions#deleting-a-promise-revision)
is deleted and no Resource uses the version any more.

Supplying a [custom service account](#custom-service-account) changes the service account
name only. The Role and binding names are still derived from the pipeline.

:::note

If you are interested in the permissions the Kratix controller holds, 
see [Kratix Control Plane Permissions](/main/platform-concepts/auth/control-plane-permissions).

:::

#### RBAC Permissions

In the pipeline spec, you can provide additional [RBAC permissions](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) to the
pipeline pod by specifying additional
[rules](https://kubernetes.io/docs/reference/access-authn-authz/rbac/#role-example)
in the `.spec.rbac.permissions`:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: env
spec:
  ...
  workflows:
    resource:
      configure:
      - apiVersion: platform.kratix.io/v1alpha1
        kind: Pipeline
        metadata:
          name: slack-notify
        spec:
          rbac:
            permissions:
              - apiGroups: [""]
                verbs: ["*"]
                resources: ["secrets"]
              - apiGroups: ["batch"]
                verbs: ["get"]
                resources: ["jobs"]
                resourceNames: ["my-job"]
        ...
```

The above example provides the pipeline pod with the ability in its own
namespace to have full control over the secrets, and the ability to `get` a Job
called `my-job`.

##### Cross Namespace RBAC Permissions
You can also provide RBAC permissions across namespaces by specifying the
`resourceNamespace` field in the RBAC permissions. This field is optional and if
not set it defaults to the namespace of the pipeline. If set to `*`, the
underlying ClusterRole is bound to a ClusterRoleBinding instead of a
RoleBinding, giving the pipeline permissions across all namespaces.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: env
spec:
  ...
  workflows:
    resource:
      configure:
      - apiVersion: platform.kratix.io/v1alpha1
        kind: Pipeline
        metadata:
          name: slack-notify
        spec:
          rbac:
            permissions:
              - apiGroups: [""]
                verbs: ["get"]
                resources: ["secrets"]
                resourceNamespace: "ns-of-my-secrets"
              - apiGroups: ["batch"]
                verbs: ["get", "list"]
                resources: ["jobs"]
                resourceNamespace: "*"
        ...
```

The above example provides the pipeline pod with the ability get the secrets in
the `ns-of-my-secrets` namespace regardless of what namespace the pipeline runs
in. The pipeline also has the ability to `get` and `list` Jobs across all namespaces.

#### Service Account

Each pipelines runs with a [service
account](https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/)
unique to that namespace, which is automatically created by Kratix when the
pipeline is triggered for the first time. The service account following the
naming convention of
`<promise-name>-<workflow-type>-<workflow-action>-<pipeline-name>`. For example
the below Promise would create two service accounts:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: env
spec:
  ...
  workflows:
    resource:
      delete:
      - apiVersion: platform.kratix.io/v1alpha1
        kind: Pipeline
        metadata:
          name: slack-notify
    promise:
      configure:
      - apiVersion: platform.kratix.io/v1alpha1
        kind: Pipeline
        metadata:
          name: tf-workspace
```

- `env-resource-delete-slack-notify` would be created in each namespace where
  the resource request is made, or in the resource workflow namespace if the
  Promise [sets one](#workflows-namespace)
- `env-promise-configure-tf-workspace` would be created in the
  `kratix-platform-system` namespace, or in the Promise workflow namespace if
  the Promise [sets one](#workflows-namespace)

If the Promise has a `kratix.io/promise-version` label, each promise version gets its own
Resource workflow service account, named with the version hash described in
[Default Permissions](#default-permissions), for example
`env-resource-delete-slack-notify-3f9a1`.

#### Custom Service Account
You can provide a custom service account for the pipeline by providing the `.rbac.serviceAccount` field in the pipeline spec.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  name: env
spec:
  ...
  workflows:
    resource:
      configure:
      - apiVersion: platform.kratix.io/v1alpha1
        kind: Pipeline
        metadata:
            name: slack-notify
          spec:
            rbac:
              serviceAccount: my-service-account
```

Kratix will use this service account for the pipeline instead of the standard
one. If it does not exist, Kratix will create it and manage its lifecycle. If it
does exist, Kratix will not modify or delete the service account.

### Secrets

To access Secrets in the Pipeline, you can either [provide additional
RBAC](#role-based-access-control-rbac) so that the pipeline can `kubectl get secret` secret or pass in a
reference to the Pipeline container's `env` using `valueFrom.secretKeyRef` in
the standard Kubernetes way.

:::note

The Secret must be accessible within the Pipeline's namespace.

:::

Refer to the [Kubernetes documentation](https://kubernetes.io/docs/concepts/configuration/secret/)
for more details on Secrets in Kubernetes.

For broader context on secret handling patterns, see
[Secret management](/main/platform-concepts/secrets) and the
[Secrets management demo (video)](https://youtu.be/M_ATRRt7AoY).

Example:

```yaml
spec:
  workflows:
    resource/promise:
      configure:
        - apiVersion: platform.kratix.io/v1alpha1
          kind: Pipeline
          metadata:
            name: promise
          spec:
            containers:
              - image: <image>
                name: <name>
                env:
                  # example static env var
                  - name: SLACK_CHANNEL
                    value: network-team
                  # example secret env var
                  - name: SLACK_WEBHOOK_URL
                    valueFrom:
                      secretKeyRef:
                        # this secret needs to exists
                        name: slack-webhook
                        key: url
                  # example configmap env var
                  - name: SLACK_MSG
                    valueFrom:
                      configMapKeyRef:
                        name: slack-msg
                        key: url
```

### Pipeline Reconciliation

If a new reconciliation is triggered while a Pipeline is actively running (for
example due to a Promise or Resource update, or a deletion), Kratix waits for the
current Job to reach a terminal state before starting the new workflow from the
beginning.

## Volumes {#volumes}

Kratix will run each container in the `spec.containers` list in order,
providing a set of common volumes, as defined below.

### Input

Kratix provides an **input directory** to the container, mounted at `/kratix/input`. This
directory is populated with different files depending on the type of workflow.

#### `object.yaml`

In all workflows, all Pipeline containers will have access to an `object.yaml` file
within the `/kratix/input` directory.

The contents of this file vary as follows:
- **Promise workflows**: The `object.yaml` file contains the full Promise definition.
- **Resource workflows**: The `object.yaml` file contains the Resource Request definition
which was submitted to the Kratix platform.

This is a useful way to find out information about the Kubernetes Object the Pipeline is
being invoked for. For example, you could read the latest `status` from this input Object
and modify the behaviour of the Pipeline accordingly.

If your workflow contains multiple Pipelines, then the `object.yaml` is the only way to
communicate between the Pipelines (e.g. via status updates).

### Output

At the end of a Pipeline, all files present in the **output directory** mounted at
`/kratix/output` will be written to the [State Store](./statestore/intro).

All containers in the Pipeline can write to this volume, and any container can add, update, or remove
documents from this directory.

:::note

Files written to `/kratix/output` in `delete` Pipelines will be ignored.

:::

### Metadata

All containers in a Pipeline, whether `configure` or `delete`, have access to a shared
**metadata directory** mounted at `/kratix/metadata`.

Pipeline containers can control aspects of how Kratix behaves by creating special files in
this directory:

- `destination-selectors.yaml` can be added to any `configure` Pipeline to further refine
  where the resources in `/kratix/output` will be
  [scheduled](./destinations/multidestination-management). Since `/kratix/output` is
  ignored in `delete` Pipelines, this file has no effect there.
- `status.yaml` allows the Pipeline to communicate information about the resource back to
  the requester. See the [status documentation for more information](./resources/status).
- `workflow-control.yaml` lets the Pipeline suspend or retry itself; see
  [Workflow Control](#workflow-control) above. This applies to both `configure` and
  `delete` Pipelines.

#### Passing data between containers

Kratix scans for these files and ignores all other files in the `/kratix/metadata`
directory. If you need to pass additional information to the next container in
the Pipeline, you can safely write to the `/kratix/metadata` directory.

## Environment Variables {#environment-variables}

Kratix will set the following environment variables for all containers in the workflow:


| Variable                  | Description     |
| ------------------------- | --------------- |
| `KRATIX_WORKFLOW_ACTION`  | The action that triggered the workflow. Either `configure` or `delete`. |
| `KRATIX_WORKFLOW_TYPE`    | The type of workflow. Either `resource` or `promise`. |
| `KRATIX_PROMISE_NAME`     | The name of the Promise. |
| `KRATIX_PIPELINE_NAME`    | The name of the Pipeline. |
| `KRATIX_OBJECT_KIND`      | The kind of the object in `/kratix/input/object.yaml`. |
| `KRATIX_OBJECT_GROUP`     | The group of the object in `/kratix/input/object.yaml`. |
| `KRATIX_OBJECT_VERSION`   | The version of the object in `/kratix/input/object.yaml`. |
| `KRATIX_OBJECT_NAME`      | The name of the object in `/kratix/input/object.yaml`. |
| `KRATIX_OBJECT_NAMESPACE` | The namespace of the object in `/kratix/input/object.yaml`. |
| `KRATIX_CRD_PLURAL`       | The plural for the API defined in the Promise. |
| `KRATIX_CLUSTER_SCOPED`   | A boolean for if the Promise API is cluster scoped. |
| `KRATIX_PROMISE_VERSION`  | The version of the Promise being applied. |

By checking the `KRATIX_WORKFLOW_ACTION` and `KRATIX_WORKFLOW_TYPE` environment variables,
a container is able to discover the **context** in which it's being invoked (e.g. "I'm
running as part of a Promise Configure workflow").

This means that you could write a **single** container image to be used in all four
workflows (`promise.configure`, `promise.delete`, `resource.configure`, and
`resource.delete`), and switch the container's mode of operation based on the context.

## Kratix containers {#kratix-containers}

Each Pipeline runs as a Kubernetes Job. Each Pod the Job creates contains the
containers listed in the Pipeline and up to three Kratix-specific containers:

| Container       | What it does                                                                                                                                                                                                                                                             | `configure` Pipelines | `delete` Pipelines |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | ------------------ |
| `reader`        | Fetches the Promise or resource request that triggered the workflow and writes it to [`/kratix/input/object.yaml`](#objectyaml).                                                                                                                                         | Yes                   | Yes                |
| `work-writer`   | Creates or updates the Work from the documents in [`/kratix/output`](#output), using the Promise's scheduling and any `/kratix/metadata/destination-selectors.yaml`. If `/kratix/metadata/workflow-control.yaml` asks to suspend or retry, it leaves the Work unchanged. | Yes                   | No                 |
| `status-writer` | Updates the status of the Promise or resource request from `/kratix/metadata/status.yaml`, applies `/kratix/metadata/workflow-control.yaml`, and marks the workflow as completed after the last Pipeline. See [Metadata](#metadata).                                     | Yes                   | Yes                |

## Security Context

A Pipeline consists of containers provided in the Promise, and **three**
[Kratix-specific containers](#kratix-containers). Kratix configures its own containers
in the pipeline to run with the following [security
context](https://kubernetes.io/docs/tasks/configure-pod-container/security-context/):

```yaml
securityContext:
  allowPrivilegeEscalation: false
  capabilities:
    drop:
    - ALL
  privileged: false
  runAsNonRoot: true
  seccompProfile:
    type: RuntimeDefault
```

A Pod level security context is not set and cannot currently be configured.

Any containers provided in the Promise will by default not have any security
context set. You can set the security context for the Promise specific
containers (not Kratix containers) by either:

- Specifying the security context in the container spec, e.g.:
  ```yaml
  apiVersion: platform.kratix.io/v1alpha1
  kind: Pipeline
  metadata:
    name: # Name (must be unique within the Promise)
  spec:
    containers:
      - name: # Container name (must be unique within the Pipeline)
        image: # Container image to run
        securityContext:
          # Security context fields, e.g.:
          runAsNonRoot: false
  ```

- Specifying a global default security context in the `kratix` ConfigMap in the
  `kratix-platform-system`. See the [Kratix Config documentation](./kratix-config/config) for more information.

  ```yaml
  apiVersion: v1
  kind: ConfigMap
  metadata:
    name: kratix
    namespace: kratix-platform-system
  data:
    config: |
      workflows:
        defaultContainerSecurityContext:
          # Security context fields, e.g.:
          runAsNonRoot: false
  ```

Any security context set in the container spec will override the global default
security context.

## Workflows namespace

By default, Promise workflows run in the `kratix-platform-system` namespace, and resource
workflows run in the same namespace as the resource request. You can move resource workflows
for the whole platform with
[`workflows.resourcePipelineNamespace`](/main/reference/kratix-config/config#resourcepipelinenamespace)
in the Kratix Config, and change either kind for each Promise under `spec.workflows.config`:

- `pipelineNamespace` sets the namespace for all workflows of the Promise.
- `promise.pipelineNamespace` sets the namespace for Promise workflows only.
- `resource.pipelineNamespace` sets the namespace for resource workflows only.

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  ...
spec:
  ...
  workflows:
    config:
      pipelineNamespace: team-a # optional; needs to be an existing namespace
      promise:
        pipelineNamespace: platform-workflows # optional; overrides pipelineNamespace for Promise workflows
```

With this config, Promise workflows run in `platform-workflows`, and resource workflows run
in `team-a`.

Kratix uses the first setting that is set:

| Workflow | Used first | Then | Then | Otherwise |
|----------|------------|------|------|-----------|
| Promise workflows | `promise.pipelineNamespace` | `pipelineNamespace` | (no platform-wide setting) | `kratix-platform-system` |
| Resource workflows | `resource.pipelineNamespace` | `pipelineNamespace` | `workflows.resourcePipelineNamespace` in the Kratix Config | The resource request's namespace |

A Promise-level setting always wins over the platform-wide one, so a Promise can still run its
resource workflows in a namespace that platform users can reach.

Kratix does not create these namespaces. Each one needs to exist already, or the workflow
will not start. If the Promise workflow namespace is missing, the Promise does not become
`Available`.

Changing any of these fields changes the Promise's spec, so its Promise and resource
workflows run again, as with any other change to the spec.

None of these settings apply to [Dry Runs](/main/reference/dry-run). Dry-run
workflows run in `dryRun.pipelineNamespace` if it is set, and in the `DryRun`'s
namespace if not. See [Dry run support](#dry-run-support).

### Run Promise workflows outside `kratix-platform-system`

The `kratix-platform-system` namespace holds highly privileged service accounts. You may want
Promise workflows to run somewhere else, while resource workflows stay in the namespace of
each resource request. To do this, set only `promise.pipelineNamespace`:

```yaml
apiVersion: platform.kratix.io/v1alpha1
kind: Promise
metadata:
  ...
spec:
  ...
  workflows:
    config:
      promise:
        pipelineNamespace: platform-workflows # needs to be an existing namespace
```

Promise workflows run in `platform-workflows`. Resource workflows run in the namespace of
each resource request.

:::warning

Changing `pipelineNamespace`, `promise.pipelineNamespace` or `resource.pipelineNamespace` on
an existing Promise does not clean up workflow Jobs or Works in the namespace used before.
Kratix's cleanup only targets the namespace the Promise is set to use, so you need to delete
Jobs and Works in the other namespace yourself.

You can use label selectors to help you clean up Jobs and Works in the other namespace. For example:
```bash
kubectl delete jobs -n <old-namespace> \
  -l app.kubernetes.io/managed-by=Kratix,kratix.io/promise-name=<promise-name>

kubectl delete works -n <old-namespace> \
  -l kratix.io/promise-name=<promise-name>
```

:::
