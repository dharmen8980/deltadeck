// Rules shared by web/ and site/ eslint.config.mjs. Plain config objects with no imports: this file
// sits outside both packages, so it cannot resolve their eslint plugins itself. Each package spreads
// it after the eslint-config-next presets.
const eslintBase = [
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
    },
  },
  // Override default ignores of eslint-config-next (same list as its defaults).
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"] },
];

export default eslintBase;
