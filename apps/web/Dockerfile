FROM node:22-alpine AS base
WORKDIR /app

COPY package.json ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/ui/package.json ./packages/ui/
COPY packages/whiteboard-schema/package.json ./packages/whiteboard-schema/
COPY apps/web/package.json ./apps/web/

RUN npm install

COPY server.mjs ./
COPY packages ./packages
COPY apps/web ./apps/web

RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server.mjs"]
