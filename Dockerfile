FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends cups-client python3-fitz python3-pil && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY *.js *.py ./
COPY public ./public
EXPOSE 8080
CMD ["node", "server.js"]
