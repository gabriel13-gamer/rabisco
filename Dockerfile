FROM node:20-alpine
WORKDIR /app
COPY server.js ./
COPY public ./public
ENV PORT=8000 DATA_FILE=/data/data.json
VOLUME /data
EXPOSE 8000
CMD ["node","server.js"]
