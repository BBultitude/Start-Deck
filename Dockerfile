# syntax=docker/dockerfile:1
FROM node:26-alpine
ENV STARTDECK_DATA_DIR=/data \
    STARTDECK_PORT=3000
# Apply Alpine security updates the base image has not picked up yet, drop npm (the app has no dependencies and nothing
# installs packages at run time; npm's bundled tar only adds scanner findings and attack surface), then create an
# unprivileged user.
RUN apk upgrade --no-cache \
    && rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
    && addgroup -S -g 10001 startdeck \
    && adduser -S -D -H -u 10001 -G startdeck -s /sbin/nologin startdeck \
    && mkdir /data && chown 10001:10001 /data
WORKDIR /app
# Allow-list: the page and the server, nothing else (no tests, docs or secrets).
COPY index.html ./
COPY server/index.mjs ./server/
USER 10001
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.STARTDECK_PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server/index.mjs"]
