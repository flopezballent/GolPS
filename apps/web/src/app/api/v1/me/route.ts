import { NextResponse, type NextRequest } from "next/server";
import { apiUser, handle, unauthorized } from "@/server/api";
import { fromPg } from "@/server/errors";

/**
 * DELETE /api/v1/me — elimina la cuenta del usuario con todas sus rondas y golpes.
 * No se puede deshacer. Cierra la sesión en este navegador.
 */
export async function DELETE(request: NextRequest) {
  return handle(async () => {
    const session = await apiUser(request);
    if (!session) return unauthorized();
    const { error } = await session.db.rpc("delete_my_account");
    if (error) throw fromPg(error, "No se pudo eliminar la cuenta");
    // El usuario ya no existe: solo se borran las cookies de sesión de este navegador.
    await session.db.auth.signOut({ scope: "local" }).catch(() => undefined);
    return new NextResponse(null, { status: 204 });
  });
}
