import { buildApp } from './app.js';

// Solo para el e2e: todas sus pruebas llegan desde 127.0.0.1 al mismo proceso, y
// con el tope global de produccion (120 por minuto, recursos incluidos) la ultima
// recibia 429 hasta en el CSS. En produccion no se define y manda el de app.ts.
const limiteGlobal = Number(process.env.GLOBAL_RATE_LIMIT);
const app = await buildApp(
  Number.isInteger(limiteGlobal) && limiteGlobal > 0 ? { globalLimit: limiteGlobal } : {},
);
await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
