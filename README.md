# GolPS

GPS de golf como PWA. Las canchas se suman a la plataforma y los jugadores la usan gratis para ver
distancias a la entrada, centro y fondo del green desde su posición, y anotar golpes.

> Estado: **Fase 2** — flujo del jugador (canchas cercanas, distancias en vivo, golpes y tarjeta) y API REST pública.

## Estructura

```
apps/web/                 Next.js 16 (App Router) + Tailwind 4 + next-intl
  src/app/admin/          Panel del club (canchas, hoyos, editor de puntos)
  src/components/map/     <GolfMap>: ÚNICO lugar que conoce al proveedor de mapas
    providers/maplibre/   MapLibre GL JS + satelital Esri + calles OSM (por defecto, sin cuenta)
    providers/mapbox/     Mapbox GL JS (opcional, requiere token)
  src/lib/location/       Adaptador web de geolocalización (LocationSource de core)
  src/server/             Auth helpers, servicios de datos (RLS) y errores
  messages/es.json        Textos (i18n)
packages/core/            Lógica pura sin UI: haversine, unidades, promedio GPS, completitud
                          de hoyos, modelo de ronda. Reutilizable en React Native y relojes.
packages/contracts/       Esquemas zod de la API REST → tipos compartidos + documento OpenAPI
supabase/
  migrations/             Esquema, RLS, vistas y funciones (fuente de verdad de la base)
  seed.sql                Cancha de ejemplo: El Valle de Tandil (18 hoyos)
```

### Decisiones clave

- **Mapas desacoplados.** Ningún archivo fuera de `components/map/providers/` puede importar un SDK
  de mapas (lo bloquea ESLint con `no-restricted-imports`). El proveedor se elige con
  `NEXT_PUBLIC_MAP_PROVIDER`:
  - `maplibre` (por defecto): gratis y sin cuenta. Satelital de Esri World Imagery (en Tandil hay
    imagen hasta zoom 17, ~1 m/píxel; más cerca se amplía esa imagen) y calles de OpenStreetMap.
    Sirve para validar; para uso comercial a escala revisar los términos de Esri/OSM o pasar a un
    proveedor con contrato.
  - `mapbox`: requiere `NEXT_PUBLIC_MAPBOX_TOKEN`.
  - Para sumar Google Maps: crear `providers/google/GoogleGolfMap.tsx` que implemente `GolfMapProps`
    y registrarlo en `GolfMap.tsx`.
- **Coordenadas WGS84** en `geography(Point, 4326)`. Hacia la app siempre viajan como
  `{ lat, lng }` (vistas `courses_v` / `holes_v`, funciones `point_json` / `json_point`).
- **Autorización en Postgres (RLS).** La app usa siempre el cliente con la sesión del usuario;
  los admins de club solo pueden editar sus canchas. `is_active` de una cancha solo lo cambia el
  superadmin (`set_course_active`).
- **GRANT explícitos.** Los proyectos nuevos de Supabase no dan privilegios automáticos sobre
  tablas nuevas: cada tabla que se agregue necesita sus `grant ... to anon/authenticated` en la
  migración (ver `20261212000002_grants.sql`), además de sus políticas RLS.
- **Greens como polígonos** (`hole_features`, tipo `green`; preparada para `bunker` y `water`).
  Entrada, centro y fondo se calculan en el cliente desde la posición del jugador
  (`packages/core/src/geo/polygon.ts`): punto del borde más cercano, centroide y punto más lejano.
- **Ubicación de la cancha automática:** se recalcula como centroide de tees y greens.

## Requisitos

- Node 22+ (`.nvmrc` → 24)
- pnpm 10 (`corepack enable pnpm`; si da error de permisos:
  `corepack enable --install-directory /opt/homebrew/bin pnpm`)
- Cuenta en [Supabase](https://supabase.com) (el mapa por defecto no necesita cuenta)

## Setup

### 1. Dependencias

```bash
pnpm install
```

### 2. Proyecto de Supabase

1. Crear un proyecto en supabase.com (región **South America (São Paulo)**). Guardar la contraseña de la base.
2. Vincular y aplicar el esquema + seed:

   ```bash
   pnpm exec supabase login
   pnpm db:link --project-ref <project-ref>      # el ref está en la URL del dashboard
   pnpm db:push                                   # aplica supabase/migrations
   pnpm db:seed                                   # aplica migraciones pendientes + supabase/seed.sql
   ```

   Alternativa sin CLI: pegar el contenido de `supabase/migrations/*.sql` y luego `supabase/seed.sql`
   en **SQL Editor** del dashboard.

3. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000` (en producción, la URL de Vercel)
   - Redirect URLs: `http://localhost:3000/auth/callback` y `https://<tu-dominio>/auth/callback`

4. **Login con Google** (opcional): en Google Cloud Console crear un OAuth Client (Web) con redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`, y cargar client id/secret en
   **Authentication → Providers → Google**.

### 3. Variables de entorno

```bash
cp apps/web/.env.example apps/web/.env.local
```

| Variable | Dónde se obtiene |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable) |
| `NEXT_PUBLIC_MAP_PROVIDER` | `maplibre` (por defecto) o `mapbox` |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Solo con `mapbox`: Mapbox → Access tokens (`pk.*`) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` |

No hace falta la `service_role` key: la app nunca la usa.

### 4. Hacerte superadmin

Ingresá una vez en `http://localhost:3000/login` para que se cree tu usuario, y después en el SQL Editor:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where email = 'tu@email.com';
```

El superadmin ve y edita todos los clubes, y puede activar/desactivar canchas.

Para asignar un **admin de club** (hasta que exista el registro de clubes, fase 4):

```sql
insert into public.club_members (club_id, user_id, role)
select '00000000-0000-4000-a000-000000000001', id, 'owner'
from auth.users where email = 'admin@club.com';
```

### 5. Correr

```bash
pnpm dev          # http://localhost:3000
```

Para probar el GPS desde el celular hace falta HTTPS: `pnpm --filter web exec next dev --experimental-https`
o un túnel (ngrok / cloudflared).

## API REST

Pública y documentada: **`/api/docs`** (Scalar) y el documento OpenAPI en **`/api/v1/openapi.json`**.
Los contratos viven en `packages/contracts` (zod), así la app móvil y los relojes usan los mismos tipos.

| Endpoint | Descripción |
|---|---|
| `GET /api/v1/courses?lat=&lng=&q=&limit=` | Canchas activas ordenadas por cercanía y/o filtradas por nombre |
| `GET /api/v1/courses/{courseId}` | Cancha con sus hoyos: tee y polígono del green |
| `PUT /api/v1/rounds/{roundId}` | Sube o actualiza una ronda completa del usuario (idempotente) 🔒 |
| `GET /api/v1/me/rounds?courseId=` | Historial del usuario 🔒 |
| `GET /api/v1/me/rounds/{roundId}` | Una ronda del usuario con sus hoyos 🔒 |

🔒 requiere sesión.

Autenticación opcional con `Authorization: Bearer <access_token de Supabase>` (apps nativas) o la
cookie de sesión (web). Todas las consultas pasan por RLS.

## Flujo del jugador

`/` → **Jugar** → `/play` (canchas cercanas / búsqueda) → `/play/{courseId}` (salida del 1 o del 10,
unidades) → `/round/{roundId}` (distancias en vivo, golpes, putts, mapa, tarjeta).

La ronda se juega en el dispositivo (IndexedDB, con los datos de la cancha: funciona sin señal).
Si el jugador ingresó, se sube a su cuenta (`lib/player/sync.ts`): poco después de cada cambio, al
volver la conexión y al ingresar (incluye las rondas jugadas sin cuenta en ese teléfono). Historial y
estadísticas en `/me`.

### Login del jugador: código por email
El email trae un link **y un código de 6 dígitos**. El código sirve aunque el link se abra en otro
navegador (p. ej. con GolPS instalada en la pantalla de inicio del iPhone). En Supabase →
**Authentication → Emails**, las plantillas **Magic Link** y **Confirm signup** tienen que incluir
`{{ .Token }}`.

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | App web en modo desarrollo |
| `pnpm build` | Build de producción |
| `pnpm test` | Tests unitarios (`packages/core` y `packages/contracts`, Vitest) |
| `pnpm typecheck` | TypeScript en todo el monorepo |
| `pnpm lint` | ESLint (incluye la regla que aísla el proveedor de mapas) |
| `pnpm db:push` | Aplica migraciones al proyecto vinculado |
| `pnpm db:seed` | Aplica migraciones + seed |
| `pnpm db:types` | Genera tipos TS desde el esquema remoto |

## Datos de ejemplo

`supabase/seed.sql` crea el club y la cancha **El Valle de Tandil** (18 hoyos, activa). Tees y greens
son **sintéticos**: están dentro del contorno real de la cancha según OpenStreetMap, pero no coinciden
con los reales (los greens son polígonos aproximados) y el par/handicap es genérico (par 72).
Corregilos desde el editor de hoyos.

## Deploy (Vercel)

1. Importar el repo; **Root Directory**: `apps/web` (Vercel detecta pnpm y el workspace).
2. Cargar las variables de entorno de la tabla de arriba (con `NEXT_PUBLIC_SITE_URL` = URL de producción).
3. Agregar `https://<dominio>/auth/callback` a las Redirect URLs de Supabase.

## Roadmap

1. ✅ Setup + esquema + auth + panel admin con edición de puntos en el mapa
2. ✅ Flujo del jugador: canchas cercanas, pantalla de hoyo con distancias, anotación de golpes, API REST + OpenAPI
3. Marcado in situ ("Marcar aquí"), auto-detección de hoyo, modo offline, historial
4. Registro de clubes, panel de superadmin (pagos más adelante)
