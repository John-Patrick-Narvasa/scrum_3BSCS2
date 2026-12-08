import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    globals: true,
    include: ['test/unit/**/*.test.ts'],
    clearMocks: true,
    env: {
      OTP_SECRET: 'vitest-unit-otp-secret',
    },
  },
})