FROM node:24-alpine AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev
COPY backend/src ./src
COPY --from=web /web/dist ./public
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
EXPOSE 5000
CMD ["node", "src/index.js"]
