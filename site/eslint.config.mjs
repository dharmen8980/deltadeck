import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import eslintBase from "../eslint.base.mjs";

const eslintConfig = defineConfig([...nextVitals, ...nextTs, ...eslintBase]);

export default eslintConfig;
