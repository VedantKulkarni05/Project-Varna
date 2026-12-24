FROM node:24-alpine
WORKDIR /project/server
COPY server/package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY server/src ./src
COPY src/sync/contract.ts /project/src/sync/
COPY src/storage/types.ts /project/src/storage/
USER node
CMD ["npm", "start"]
