module.exports = {
  env: {
    node: true,
    es2021: true,
    jest: true
  },
  extends: [
    'airbnb-base'
  ],
  plugins: [
    'import'
  ],
  parserOptions: {
    ecmaVersion: 12,
    sourceType: 'module'
  },
  rules: {
    // General
    'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'warn',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'warn',
    
    // Imports
    'import/prefer-default-export': 'off',
    'import/no-unresolved': 'off', // Handle with TypeScript later if needed
    'import/extensions': ['error', 'ignorePackages', {
      js: 'never',
      json: 'never'
    }],
    
    // Spacing and formatting
    'max-len': ['error', { code: 120, ignoreUrls: true }],
    'indent': ['error', 2],
    'quotes': ['error', 'single'],
    'semi': ['error', 'always'],
    'comma-dangle': ['error', 'never'],
    
    // Functions
    'arrow-parens': ['error', 'as-needed'],
    'no-param-reassign': ['error', { props: false }],
    'prefer-destructuring': ['error', { object: true, array: false }],
    
    // Objects and arrays
    'object-shorthand': 'error',
    'prefer-template': 'error',
    
    // Error handling
    'no-useless-catch': 'off',
    'prefer-promise-reject-errors': 'error',
    
    // Best practices
    'no-var': 'error',
    'prefer-const': 'error',
    'no-else-return': 'error',
    'no-multiple-empty-lines': ['error', { max: 1 }],
    
    // Database and security
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error'
  },
  overrides: [
    {
      files: ['**/*.test.js', '**/*.spec.js'],
      env: {
        jest: true
      },
      rules: {
        'no-unused-expressions': 'off',
        'max-len': 'off'
      }
    },
    {
      files: ['scripts/**/*.js'],
      rules: {
        'no-console': 'off'
      }
    }
  ],
  settings: {
    'import/resolver': {
      node: {
        extensions: ['.js', '.json']
      }
    }
  }
};
