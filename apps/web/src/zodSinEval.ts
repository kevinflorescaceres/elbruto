import { z } from 'zod/mini';

// Zod 4 compila los esquemas con new Function si puede. La CSP no lo permite (app.ts) y Zod
// vuelve solo al modo sin compilar; asi ni lo intenta. Va en su archivo, y main.tsx lo
// importa el primero: lo mira al crear cada esquema, y los de shared se crean al importarlos.
z.config({ jitless: true });
