FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json tsconfig.json next.config.js postcss.config.js tailwind.config.ts next-env.d.ts ./
RUN npm ci
COPY app ./app
COPY styles ./styles
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start", "--", "-H", "0.0.0.0", "-p", "3000"]
