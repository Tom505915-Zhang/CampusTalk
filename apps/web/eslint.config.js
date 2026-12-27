import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
export default [
  { ignores: ["dist/**", "playwright-report/**", "test-results/**"] },
  ...ts.configs.recommended,
  { plugins: { "react-hooks": hooks }, rules: hooks.configs.recommended.rules },
];
