import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'kini-mobile',
    include: ['src/**/*.test.ts', 'maestro/**/*.test.ts'],
  },
});
