import { LocalNotifications } from "@capacitor/local-notifications";
import { recordPromptedShot, type ShotPromptData } from "@/lib/player/promptedShot";

// Aviso «¿Registrar golpe?» en la app de iPhone (solo se importa dentro de la app).
// Es una notificación local con dos botones: iOS la muestra también en el Apple Watch cuando el
// teléfono está bloqueado, sin necesidad de una app para el reloj.

const ACTION_TYPE = "GOLPS_SHOT_PROMPT";
const RECORD = "record";
/** Un solo aviso a la vez: el nuevo reemplaza al anterior. */
const NOTIFICATION_ID = 7001;

let ready: Promise<boolean> | null = null;

/** Registra los botones y pide permiso de notificaciones (una vez por sesión de la app). */
export function setupShotPrompt(): Promise<boolean> {
  ready ??= (async () => {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: ACTION_TYPE,
          actions: [
            // Sin `foreground`: el golpe se anota sin abrir la app.
            { id: RECORD, title: "Registrar golpe" },
            { id: "no", title: "No", destructive: true },
          ],
        },
      ],
    });
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display === "granted") return true;
    return (await LocalNotifications.requestPermissions()).display === "granted";
  })().catch(() => false);
  return ready;
}

export async function showShotPrompt(data: ShotPromptData & { shotNumber: number }): Promise<void> {
  if (!(await setupShotPrompt())) return;
  await clearShotPrompt();
  const { shotNumber, ...extra } = data;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: NOTIFICATION_ID,
        title: `Hoyo ${data.hole} · ¿golpe ${shotNumber}?`,
        body: "Te detuviste. ¿Registro el golpe en este lugar?",
        actionTypeId: ACTION_TYPE,
        // Con sonido el Apple Watch vibra (sin sonido la notificación llega muda al reloj).
        // Archivo en apps/mobile/www; si faltara, iOS usa el sonido por defecto.
        sound: "golpe.wav",
        interruptionLevel: "active",
        extra,
      },
    ],
  });
}

/** Retira el aviso (si el jugador siguió caminando sin responder, o terminó la ronda). */
export async function clearShotPrompt(): Promise<void> {
  await LocalNotifications.removeDeliveredNotificationsById({ ids: [NOTIFICATION_ID] }).catch(() => {});
  await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] }).catch(() => {});
}

/** Escucha los botones del aviso. Devuelve la función para dejar de escuchar. */
export function listenShotPromptActions(): () => void {
  const handle = LocalNotifications.addListener("localNotificationActionPerformed", ({ actionId, notification }) => {
    if (notification.actionTypeId !== ACTION_TYPE && notification.id !== NOTIFICATION_ID) return;
    if (actionId !== RECORD) return;
    const data = notification.extra as ShotPromptData | undefined;
    if (data?.roundId) void recordPromptedShot(data);
  });
  return () => void handle.then((h) => h.remove());
}
