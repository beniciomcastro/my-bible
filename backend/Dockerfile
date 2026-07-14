FROM node:22-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund --loglevel=error

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
