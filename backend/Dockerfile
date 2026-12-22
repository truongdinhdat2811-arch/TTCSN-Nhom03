FROM node:20-alpine

WORKDIR /usr/src/app

COPY backend/package*.json ./backend/

RUN cd backend && npm install --omit=dev

COPY frontend ./frontend
COPY backend ./backend

WORKDIR /usr/src/app/backend

EXPOSE 3000

CMD ["sh", "-c", "node scripts/migrate.js && node scripts/seed.js && node server/server.js"]
