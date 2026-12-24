# Frontend: dependencies and sources. Also used for the frontend tests and the
# dev server.
FROM node:24-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY assets/ /src/assets/
COPY frontend/ ./

FROM frontend AS frontend-build
RUN npx nuxt generate

# Backend: dependencies and sources. Also used for the backend tests and the
# dev server. The translations are copied for the test of the error codes.
FROM golang:1.26-alpine AS backend
RUN adduser -D -u 10001 vtt && mkdir -p /data /src/backend && chown vtt /data /src/backend
USER vtt
WORKDIR /src/backend
COPY --chown=vtt backend/go.mod backend/go.sum ./
RUN go mod download
COPY --chown=vtt backend/ ./
COPY frontend/i18n/locales/ /src/frontend/i18n/locales/

FROM backend AS backend-build
COPY --from=frontend-build /src/frontend/.output/public/ ./internal/web/dist/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /tmp/vtt-home ./cmd/vtt-home

FROM alpine:3.22 AS app
RUN adduser -D -H -u 10001 vtt && mkdir /data && chown vtt /data
COPY --from=backend-build /tmp/vtt-home /usr/local/bin/vtt-home
USER vtt
ENV VTT_ADDR=:8080 VTT_DATA_DIR=/data
EXPOSE 8080
VOLUME /data
ENTRYPOINT ["vtt-home"]
