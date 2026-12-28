module.exports = {
  preset: 'jest-expo',
  modulePathIgnorePatterns: ['<rootDir>/tools/ios54/', '<rootDir>/tools/ios58/'],
  testMatch: ['<rootDir>/__tests__/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/__tests__/setup.js'],
  clearMocks: true,
  testTimeout: 12000
};
