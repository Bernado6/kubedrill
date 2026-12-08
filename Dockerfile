# Stage 1: build the static site.
# Installs exact locked dependencies, validates every question file against the
# schema, typechecks and bundles. Any failure stops the image build.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run validate && npm run build

# Stage 2: serve dist/ with nginx as a non-root user.
# nginx-unprivileged runs as user nginx (uid 101, gid 101), keeps its pid file
# and temp dirs under /tmp, and listens on 8080 instead of 80, so no root
# capability is needed to bind the port. The numeric USER lets Kubernetes
# enforce runAsNonRoot: true without inspecting the image.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=101:101 --from=build /app/dist /usr/share/nginx/html
USER 101:101
EXPOSE 8080
