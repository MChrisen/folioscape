# The app for Home Assistant, and an ordinary container for everybody else:
#   docker run -d --name folioscape -p 8787:8787 -v folioscape:/data ghcr.io/mchrisen/folioscape
FROM node:24-alpine
WORKDIR /app
COPY package.json server.mjs index.html config.html manifest.webmanifest style.css settings-page.css icon.svg icon-180.png LICENSE ./
COPY fonts ./fonts
COPY js ./js
COPY tools ./tools
ENV FOLIOSCAPE_DATA=/data NODE_ENV=production
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:8787/api/health || exit 1
CMD ["node", "tools/home-assistant-app.mjs"]
