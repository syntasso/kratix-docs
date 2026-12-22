FROM registry.k8s.io/git-sync/git-sync:v4.8.1@sha256:6eabb33faf08810811756f364a8e2ec9a3a2622363352e469f7bef78cc2294f5 AS sync
FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
USER root
RUN apk add --no-cache git ca-certificates tini
COPY --from=sync /git-sync /usr/local/bin/git-sync
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 start.sh /usr/local/bin/start-preview
USER 101
ARG PRODUCT
RUN test "$PRODUCT" = kratix || test "$PRODUCT" = ske
ENV GITSYNC_REPO=https://github.com/syntasso/kratix-docs.git \
    GITSYNC_REF=refs/heads/preview-${PRODUCT} \
    GITSYNC_PERIOD=30s
# Reap Git helpers separately so the supervisor only waits on nginx and git-sync.
ENTRYPOINT ["/sbin/tini", "--", "/usr/local/bin/start-preview"]
