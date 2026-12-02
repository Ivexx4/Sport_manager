/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'jsdom',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(svg|png|jpg|jpeg|gif|webp)$': '<rootDir>/__mocks__/fileMock.js',
  },
  transform: {
    '^.+\\.(ts|tsx|js|jsx)$': ['babel-jest', {
      presets: [
        '@babel/preset-env',
        '@babel/preset-typescript',
        ['@babel/preset-react', { runtime: 'automatic' }],
      ],
      plugins: [
        // Rewrites `import.meta.env` (Vite-only) to a Jest-defined global;
        // see jest.import-meta-env.cjs. Does not affect the Vite build.
        require.resolve('./jest.import-meta-env.cjs'),
      ],
    }],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@babel|identity-obj-proxy|@babel/runtime|@testing-library|.*\\.mjs$))',
  ],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  testMatch: ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[tj]s?(x)'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/main.tsx',
    '!src/vite-env.d.ts',
  ],
  // Limiar mínimo de cobertura global (medido em 2026-12-02; arredondar para baixo à medida que os testes crescem).
  // O CI corre os testes com cobertura e falha caso os valores desçam abaixo destes limiares.
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 66,
      lines: 76,
      statements: 76,
    },
  },
  coverageReporters: ['text', 'lcov', 'html'],
}
