FROM node:22-alpine AS client-build
WORKDIR /build/client
COPY client/package.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
COPY shared/ /build/shared/
RUN npm run build

FROM node:22-alpine AS server-dependencies
WORKDIR /build/server
COPY server/package.json ./
RUN npm install --omit=dev --no-audit --no-fund

FROM node:22-alpine AS runtime
ENV NODE_ENV=production PORT=5000
WORKDIR /app/server
COPY --from=server-dependencies /build/server/node_modules ./node_modules
COPY server/package.json ./package.json
COPY server/src ./src
COPY server/scripts ./scripts
COPY --from=client-build /build/client/dist /app/client/dist
COPY shared/ /app/shared/
RUN node -e "const c = require('/app/shared/academicCalendar.json'); if (!c.transitionDate || !c.timeZone) process.exit(1);"
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:5000/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
