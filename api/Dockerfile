FROM node:22-alpine
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
# Set after the build, so devDependencies (TypeScript) were still installed for it.
# Also turns on the seed script's production guard.
ENV NODE_ENV=production
EXPOSE 4000
# Migrate first, then start. `exec` makes node PID 1 so it receives SIGTERM directly on shutdown.
CMD ["sh", "-c", "node dist/migrate.js && exec node dist/index.js"]
