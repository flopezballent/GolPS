import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // El SDK de mapas solo se usa detrás de <GolfMap>: migrar de proveedor = cambiar una carpeta.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/map/providers/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "mapbox-gl", message: "Usá <GolfMap> de @/components/map/GolfMap." },
            { name: "maplibre-gl", message: "Usá <GolfMap> de @/components/map/GolfMap." },
            { name: "@googlemaps/js-api-loader", message: "Usá <GolfMap> de @/components/map/GolfMap." },
          ],
          patterns: [
            { group: ["mapbox-gl/*", "maplibre-gl/*", "@vis.gl/*"], message: "Usá <GolfMap> de @/components/map/GolfMap." },
            { group: ["**/map/providers/**"], message: "Importá GolfMap, no un proveedor concreto." },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/vendor/**"]),
]);

export default eslintConfig;
