FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY db/migrations ./db/migrations

USER node
EXPOSE 8080

CMD ["node", "src/server.js"]