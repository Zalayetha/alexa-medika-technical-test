FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

ARG VITE_API_URL=http://localhost:3001
ENV VITE_API_URL=$VITE_API_URL

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
COPY packages/ui/package.json packages/ui/

RUN pnpm install --frozen-lockfile --filter @alexa-medika/web...

COPY packages/shared packages/shared
COPY packages/ui packages/ui
COPY apps/web apps/web

RUN pnpm --filter @alexa-medika/web build

EXPOSE 3000
CMD ["pnpm", "--filter", "@alexa-medika/web", "start"]
