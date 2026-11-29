// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Kept as a warning: remaining hits are deliberate "reset form when a sheet opens" and
      // "fetch on mount" effects, where an extra render is intended and harmless.
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
]);
