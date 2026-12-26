# Imagen unica: el servidor Fastify sirve la API y el frontend construido.
# Generica a proposito: la usa Kamal y vale igual para cualquier PaaS con Docker.
#
# Por capas: las dependencias del servidor van en una capa propia que solo cambia
# con el lockfile o un package.json; el cliente de Prisma, en otra que cambia con
# el schema, y el codigo en las ultimas, de pocos MB. Antes
# todo `/app` iba en una sola capa de 142 MiB comprimidos, nueva en cada deploy:
# con la imagen viajando por el tunel SSH de Kamal, cada deploy subia eso entero.

# Imagen base fijada por digest: un tag como 22-alpine cambia por debajo sin
# avisar. Para actualizarla: `docker buildx imagetools inspect node:22-alpine`.
ARG NODE_IMAGE=node:22-alpine@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a

# Lo que el servidor necesita para correr: sus dependencias (con prisma y tsx,
# que arrancan el contenedor) y las de los paquetes del workspace. Sin las de la
# web: en produccion la web es `dist`, y pixi.js o React no se ejecutan.
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
RUN corepack enable pnpm
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "@camorra/server..."
# Sin `prisma generate`: va en la imagen final, en su propia capa. Aqui, cada
# cambio de schema volvia a subir node_modules entero (150 MB comprimidos).
# `prisma version` descarga el schema-engine (23 MB), que no depende del schema:
# si no, lo bajaria `generate` y viajaria con el.
RUN pnpm --filter @camorra/server exec prisma version

# El frontend: todas las dependencias, el codigo y `vite build`. De aqui solo
# sale `apps/web/dist`.
FROM ${NODE_IMAGE} AS web
WORKDIR /app
RUN corepack enable pnpm
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @camorra/web build

FROM ${NODE_IMAGE}
WORKDIR /app
ENV NODE_ENV=production
# pnpm se descarga aqui al construir, no al arrancar: el usuario sin privilegios
# no tendria donde guardarlo (ni deberia bajar nada en produccion).
ENV COREPACK_HOME=/opt/corepack
RUN corepack enable pnpm

# Primero lo que casi nunca cambia; el codigo, al final y en capas pequeñas.
COPY --from=deps /app /app
RUN corepack install
# Escribe dentro de node_modules, pero la capa solo lleva lo que cambia.
COPY apps/server/prisma/schema.prisma apps/server/prisma/
COPY apps/server/prisma.config.ts apps/server/
RUN pnpm --filter @camorra/server exec prisma generate
COPY packages/engine packages/engine
COPY packages/shared packages/shared
COPY apps/server apps/server
COPY --from=web /app/apps/web/dist apps/web/dist
# El dibujo de la imagen de cada combate, empaquetado con lo suyo (ogImagen.ts).
COPY --from=web /app/apps/web/dist-og apps/web/dist-og

# Sin root: si alguien rompe el proceso, no es root dentro del contenedor. El
# codigo es de root y solo se lee; nada de la app escribe en /app. Solo en /logs, que en
# produccion es un volumen (config/deploy.yml).
RUN mkdir /logs && chown node:node /logs
USER node

EXPOSE 8080
# Las migraciones corren al arrancar y van por DIRECT_URL: a traves de un pooler
# en modo transaccion fallarian.
CMD ["sh", "-c", "pnpm --filter @camorra/server exec prisma migrate deploy && pnpm --filter @camorra/server start"]
