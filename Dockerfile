FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs index.html config.html style.css settings-page.css ./
COPY fonts ./fonts
COPY js ./js
COPY tools ./tools
ENV FOLIOSCAPE_DATA=/data
VOLUME /data
EXPOSE 8787
CMD ["node", "server.mjs"]
