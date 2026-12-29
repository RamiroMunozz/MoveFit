import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const domainBoundary = {
  name: "movefit/domain-boundary",
  files: ["src/domain/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
  // Los comentarios eslint-disable no deben ocultar una infracción.
  linterOptions: { noInlineConfig: true },
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            // Solo se permiten especificadores ./ y @/domain/ que no contengan "..".
            regex: "^(?!(?:\\./|@/domain/)(?!.*\\.\\.))",
            caseSensitive: true,
            message: "src/domain solo puede importar módulos ./ o @/domain/.",
          },
        ],
      },
    ],
    // Importaciones indirectas y JSX, que no-restricted-imports no detecta.
    "no-restricted-syntax": [
      "error",
      "ImportExpression",
      "TSImportType",
      "TSImportEqualsDeclaration",
      "Identifier[name='require']",
      "JSXElement",
      "JSXFragment",
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Reemplaza las exclusiones predeterminadas de eslint-config-next.
  globalIgnores([
    // Exclusiones predeterminadas de eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Resultados de pruebas:
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
  ]),
  // Debe quedar al final para que ningún otro bloque lo reemplace.
  domainBoundary,
]);

export default eslintConfig;
