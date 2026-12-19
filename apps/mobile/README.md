# GolPS para iPhone (Capacitor)

La app nativa abre la web de producción (`capacitor.config.ts` → `server.url`) y le suma lo nativo.
La web sigue siendo una sola: lo nativo se activa solo cuando corre dentro de la app.

## Requisitos (gratis)

- **Xcode** completo, desde la App Store de la Mac (las Command Line Tools no alcanzan).
- Tu **Apple ID** agregado en Xcode → Settings → Accounts (equipo "Personal Team").
  Con eso la app se instala en tu iPhone sin cuenta paga; la firma dura 7 días y se renueva
  corriéndola de nuevo desde Xcode.

## Correr en tu iPhone

```sh
pnpm install                 # en la raíz del repo
cd apps/mobile
pnpm sync                    # copia la config y los plugins al proyecto de Xcode
pnpm open                    # abre ios/App/App.xcodeproj en Xcode
```

En Xcode:

1. Target **App** → **Signing & Capabilities** → Team: tu "Personal Team".
   Si Xcode dice que el bundle id `ar.golps.app` no está disponible, cambialo ahí por uno tuyo
   (p. ej. `ar.golps.app.tunombre`) solo para probar.
2. Conectá el iPhone por cable y elegilo arriba como destino. Botón ▶︎ (Run).
3. En el iPhone, la primera vez: Ajustes → General → VPN y gestión de dispositivos →
   confiar en tu Apple ID. En iOS 16+ también: Ajustes → Privacidad y seguridad → Modo de desarrollador.

## Probar contra otra URL

```sh
CAP_SERVER_URL=https://<preview>.vercel.app pnpm sync
```
