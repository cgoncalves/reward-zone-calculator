FROM docker.io/library/nginx:stable-alpine

COPY nginx.conf /etc/nginx/nginx.conf
COPY index.html styles.css app.mjs catalog.mjs catalog-editor.mjs optimizer.mjs favicon.png /srv/rhrp/

USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
