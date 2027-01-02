import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import eslintBase from "../eslint.base.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...eslintBase,
  // Size nudge (warning; scripts/check-sizes.mjs is the enforced limit) and no magic numbers (error:
  // name the value in the feature's constants.ts or a local constant).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "max-lines": ["warn", { max: 250, skipBlankLines: true, skipComments: true }],
      "@typescript-eslint/no-magic-numbers": [
        "error",
        {
          ignore: [-1, 0, 1, 2],
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
          ignoreClassFieldInitialValues: true,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
        },
      ],
    },
  },
  // Constants modules are where the numbers get their names.
  {
    files: ["src/**/constants/**/*.ts", "src/**/constants.ts"],
    rules: { "@typescript-eslint/no-magic-numbers": "off" },
  },
  // Temporary: the shell split (W4a) names the search-highlight cap (slice(0, 200)); drop this then.
  {
    files: ["src/components/app-shell.tsx"],
    rules: { "@typescript-eslint/no-magic-numbers": "warn" },
  },
  {
    files: ["test/**/*.ts"],
    rules: { "max-lines": ["warn", { max: 400, skipBlankLines: true, skipComments: true }] },
  },
]);

export default eslintConfig;
