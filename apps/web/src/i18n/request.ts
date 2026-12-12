import { getRequestConfig } from "next-intl/server";
import { defaultLocale } from "./config";

// Sin prefijo de idioma en la URL por ahora: siempre español.
// Para sumar idiomas: leer cookie/Accept-Language acá y agregar messages/<locale>.json.
export default getRequestConfig(async () => {
  const locale = defaultLocale;
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "America/Argentina/Buenos_Aires",
  };
});
