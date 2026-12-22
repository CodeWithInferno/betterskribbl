FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080 PROXY_HOPS=1
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY shared ./shared
COPY migrations ./migrations
COPY certs ./certs
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8080
# node directly, not npm, so the stop signal arrives and rooms are handed over.
CMD ["node", "server/index.ts"]
