import js from "@eslint/js";
import next from "eslint-config-next";

const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "src/generated/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  js.configs.recommended,
  {
    rules: {
      "no-undef": "off",
    },
  },
  ...next,
];

export default eslintConfig;