FROM node:20-alpine

WORKDIR /app

COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile

COPY tsconfig*.json nest-cli.json ./
COPY src ./src

RUN yarn build

EXPOSE 3005

CMD ["yarn", "start:prod"]
