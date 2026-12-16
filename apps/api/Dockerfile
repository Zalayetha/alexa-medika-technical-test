FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/

RUN pnpm install --frozen-lockfile --filter @alexa-medika/api...

COPY packages/shared packages/shared
COPY packages/db packages/db
COPY apps/api apps/api

EXPOSE 3001
CMD ["sh", "-c", "pnpm --filter @alexa-medika/db db:bootstrap && pnpm --filter @alexa-medika/api start"]
