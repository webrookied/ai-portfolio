import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Lint 配置。
 * 在 create-next-app 生成的基础上加严，把项目里前后端都适用的规范固化成规则，
 * 而不是只写在文档里靠自觉：
 *   - any / 非空断言 / 隐式 any 一律报错（后端返回值必须显式收窄）
 *   - 未处理的 Promise 报错（API 路由与用例层的异步错误不能被吞掉）
 *   - react/no-danger 报错，从工具层面禁止 dangerouslySetInnerHTML
 *   - 只允许 warn/error 输出，禁止把调试用 console.log 带进仓库
 */
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // 打开类型感知规则需要项目自身的 tsconfig
    languageOptions: {
      parserOptions: {
        // eslint.config.mjs 自身不在 tsconfig include 里，放行到默认项目，
        // 否则根目录的 .mjs 会报 "not found by the project service"
        projectService: {
          allowDefaultProject: ["*.mjs"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // ---- 通用 ----
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-var": "error",
      "prefer-const": "error",
      "no-console": ["error", { allow: ["warn", "error"] }],

      // ---- TypeScript ----
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "separate-type-imports" },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "all",
          argsIgnorePattern: "^_",
          caughtErrors: "all",
          caughtErrorsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/await-thenable": "error",

      // ---- React ----
      "react/no-danger": "error",
      "react/no-children-prop": "error",
      "react/self-closing-comp": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  // 词库导入 SQL 与脚本工具不参与 lint
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "db/**",
    "public/**",
  ]),
]);

export default eslintConfig;
