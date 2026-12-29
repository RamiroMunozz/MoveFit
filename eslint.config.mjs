import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const domainBoundary = {
  name: "movefit/domain-boundary",
  files: ["src/domain/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}"],
  // eslint-disable comments must not hide a violation.
  linterOptions: { noInlineConfig: true },
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            // Allow only ./ and @/domain/ specifiers that contain no "..".
            regex: "^(?!(?:\\./|@/domain/)(?!.*\\.\\.))",
            caseSensitive: true,
            message: "src/domain may only import ./ or @/domain/ modules.",
          },
        ],
      },
    ],
    // Indirect imports and JSX, which no-restricted-imports does not see.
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
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test output:
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "blob-report/**",
  ]),
  // Keep last so that no other block overrides it.
  domainBoundary,
]);

export default eslintConfig;
