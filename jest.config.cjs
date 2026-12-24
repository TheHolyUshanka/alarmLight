// Resolve aliases from the same source as TypeScript and Expo Metro.
const { paths } = require('./tsconfig.json').compilerOptions;
process.env.TZ = 'Europe/Copenhagen';
module.exports = {
  preset: 'jest-expo/android',
  moduleNameMapper: Object.fromEntries(
    Object.entries(paths).map(([pattern, [path]]) => [
      '^' + pattern.replace('*', '(.*)') + '$',
      '<rootDir>/' + path.slice(2).replace('*', '$1'),
    ]),
  ),
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testMatch: ['<rootDir>/src/**/*.test.ts?(x)'],
};
