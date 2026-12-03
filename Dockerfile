FROM node:26-alpine AS build
WORKDIR /app

COPY package.json ./
RUN npm install

COPY . .
RUN npm run build

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server ./server
COPY --from=build /app/dist ./dist

EXPOSE 10000
CMD ["npm", "start"]
