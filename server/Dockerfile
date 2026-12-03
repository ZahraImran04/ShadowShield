FROM node:20-slim AS builder

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev && npm install --no-save typescript @types/node @types/express @types/cors

COPY . .
RUN npx tsc -p tsconfig.json

FROM node:20-slim AS runner

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

COPY package.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 8080

CMD ["node", "dist/index.js"]
