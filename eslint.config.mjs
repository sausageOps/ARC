import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

/**
 * ESLint flat configuration (ESLint 9).
 *
 * `eslint-config-next@15.5.29` is still published in the legacy `eslintrc`
 * format, so it is consumed here through ESLint's official FlatCompat shim.
 * `@eslint/eslintrc` is already present as a transitive dependency of eslint
 * itself, so this adds no package to the project.
 *
 * Deliberately NOT enabled: `next/typescript`'s `no-explicit-any` etc. at
 * error level project-wide — see PHASE_3 report "rules NOT enabled" for why.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  // ---- Global ignores (build output, deps, generated) ----
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "out/**",
      "build/**",
      "dist/**",
      "coverage/**",
      "next-env.d.ts",
      "tsconfig.tsbuildinfo",
    ],
  },

  // ---- Next.js core-web-vitals + TypeScript rules ----
  ...compat.extends("next/core-web-vitals", "next/typescript"),

  // ---- Project conventions ----
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    rules: {
      // Unused code is a real signal; allow intentional throwaways.
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // console is used deliberately in this codebase's perf/WebGL guards,
      // but stray debug logging should still surface as a warning.
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
      // `==` null checks are idiomatic in this project.
      eqeqeq: ["warn", "smart"],
      // Guard against accidental debugger statements shipping.
      "no-debugger": "error",
      // Prefer const where possible, but don't fight reassignment patterns.
      "prefer-const": ["warn", { destructuring: "all" }],
    },
  },

  // ---- Tests: relax rules that fight assertion style ----
  {
    files: ["tests/**/*.{ts,js,mjs}"],
    rules: {
      "no-console": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
];

export default eslintConfig;
