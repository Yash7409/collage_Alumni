FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json* ./
COPY backend/package.json backend/package-lock.json* ./backend/
COPY client/package.json client/package-lock.json* ./client/

RUN npm install

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

VOLUME ["/app/backend/db", "/app/backend/uploads", "/app/backend/backups"]

CMD ["npm", "start"]
