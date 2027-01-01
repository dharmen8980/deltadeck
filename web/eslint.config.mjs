import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import eslintBase from "../eslint.base.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...eslintBase,
  // Size and magic-value nudges (warnings; scripts/check-sizes.mjs is the enforced limit).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/ui/**"],
    rules: {
      "max-lines": ["warn", { max: 250, skipBlankLines: true, skipComments: true }],
      "@typescript-eslint/no-magic-numbers": [
        "warn",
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
  {
    files: ["test/**/*.ts"],
    rules: { "max-lines": ["warn", { max: 400, skipBlankLines: true, skipComments: true }] },
  },
]);

export default eslintConfig;
