# Use official Bun image
FROM oven/bun:1 AS builder
WORKDIR /usr/src/app

# Install dependencies
COPY package.json bun.lock ./
COPY apps/be/package.json ./apps/be/
RUN bun install

# Copy source code and build
COPY . .
ENV NODE_ENV=production
WORKDIR /usr/src/app/apps/be
RUN bun run build

# Final image with just the executable
FROM oven/bun:1
WORKDIR /app
COPY --from=builder /usr/src/app/apps/be/app .

USER bun
EXPOSE 3000/tcp
ENTRYPOINT [ "bun", "run", "app" ]
