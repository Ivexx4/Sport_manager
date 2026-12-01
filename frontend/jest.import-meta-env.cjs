/**
 * Babel plugin used ONLY by the Jest suite (wired up in jest.config.cjs).
 *
 * Vite exposes `import.meta.env`, but `@babel/preset-env` does not transform
 * `import.meta`, so the CommonJS output that Jest produces still contains
 * `import.meta.env` — a syntax error in CJS ("Must use import to load ES
 * Module"). This plugin rewrites every `import.meta.env` reference to
 * `globalThis.__importMetaEnv__`, which Jest defines in jest.setup.js before
 * any test file (and therefore before `api.ts`) is evaluated.
 *
 * It is intentionally kept out of babel.config.json so it can never affect
 * the Vite build.
 */
module.exports = function importMetaEnvPlugin(babel) {
  const t = babel.types;
  return {
    name: "import-meta-env",
    visitor: {
      MemberExpression(path) {
        const { object, property } = path.node;
        if (
          object.type === "MetaProperty" &&
          object.meta.name === "import" &&
          object.property.name === "meta" &&
          property.type === "Identifier" &&
          property.name === "env"
        ) {
          path.replaceWith(
            t.memberExpression(t.identifier("globalThis"), t.identifier("__importMetaEnv__"))
          );
        }
      },
    },
  };
};
