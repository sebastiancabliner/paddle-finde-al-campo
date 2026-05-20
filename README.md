# Paddle finde al Campo

Web app moderna, responsive y dark-first para coordinar entre Gallo, Rusi, Juan y Josilo que fines de semana pueden ir al campo.

## Stack

- Next.js + React + TypeScript
- TailwindCSS
- Framer Motion
- Componentes estilo shadcn/ui
- Supabase para persistencia simple
- Fallback automatico a `localStorage` si no hay variables de entorno
- Lista para deploy en Vercel

## Funcionalidades

- Calendario mensual de junio a diciembre del año actual.
- Foco visual en viernes, sabados y domingos.
- Selector simple de amigo sin login complejo, persistido localmente.
- Modal para marcar disponibilidad: si, no o dudoso.
- Comentarios opcionales por fecha.
- Ranking automatico de mejores findes.
- Resumen rapido por persona.
- Vista consenso con unanimidad, fechas imposibles y findes cerca de cerrarse.
- Confetti cuando un finde llega a consenso total.
- Logo PNG premium en `public/logo-paddle-campo.png`.

## Instalacion

```bash
npm install
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

## Supabase + realtime

1. Crear un proyecto en Supabase.
2. Ejecutar el SQL de `supabase/schema.sql` en el SQL Editor.
3. En Supabase, ir a Database > Replication y verificar que `availability` este habilitada para Realtime.
4. Crear `.env.local` usando `.env.example`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
```

Con estas variables, todos los amigos ven los cambios en vivo. Sin estas variables la app funciona igual en el navegador con `localStorage`, ideal para probar la UI, pero cada uno ve sus propios datos locales.

## Deploy en Vercel

1. Subir el repo a GitHub.
2. Importarlo en Vercel.
3. Agregar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en Project Settings > Environment Variables.
4. Deploy.

Cuando Vercel termine, comparti la URL publica con tus amigos. Todos entran, tocan su nombre y cualquier cambio se sincroniza por Supabase Realtime.

## Scripts

```bash
npm run dev
npm run build
npm run typecheck
npm run lint
```
