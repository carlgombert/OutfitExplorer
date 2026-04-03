# Stage 1: Build backend
FROM node:20-alpine AS server-build
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build

# Stage 2: Build frontend
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm install --no-audit --no-fund
COPY client/ ./
RUN npm run build

# Stage 3: Final production image
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

# Copy built server
COPY --from=server-build /app/server/package*.json ./server/
RUN cd server && npm ci --omit=dev
COPY --from=server-build /app/server/dist ./server/dist

# Copy built client
COPY --from=client-build /app/client/dist ./client/dist

# Expose port and start
EXPOSE 3000
CMD ["node", "server/dist/index.js"]
