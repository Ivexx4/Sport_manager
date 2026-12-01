import '@testing-library/jest-dom';

// Vite exposes `import.meta.env`, but Jest transpiles to CommonJS where
// `import.meta` does not exist. jest.import-meta-env.cjs rewrites every
// `import.meta.env` reference to `globalThis.__importMetaEnv__`; provide a
// default here so `api.ts` (which reads the base URL at load time) works,
// and so individual tests can override it.
globalThis.__importMetaEnv__ = { VITE_API_URL: "http://localhost:8080" };
