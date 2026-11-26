FROM node:24-alpine

ARG PORTAL
WORKDIR /app
ENV NODE_ENV=production

COPY ${PORTAL}/package.json ${PORTAL}/package-lock.json ./
RUN npm ci --omit=dev

COPY ${PORTAL}/server.js container/start.js sp1-notes/extract-cert.js ./
COPY ${PORTAL}/views/ ./views/

USER node
CMD ["node", "start.js"]
