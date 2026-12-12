const { RuleTester } = require('eslint');
const rule = require('./no-invalid-effect-return');

const ruleTester = new RuleTester({
  parser: require.resolve('@babel/eslint-parser'),
  parserOptions: {
    requireConfigFile: false,
    babelOptions: { presets: ['@babel/preset-react'] },
  },
});

ruleTester.run('no-invalid-effect-return', rule, {
  valid: [
    'useEffect(() => {});',
    'useEffect(() => { return; });',
    'useEffect(() => { return undefined; });',
    'useEffect(() => { return () => {}; });',
    'useEffect(() => { const cleanup = () => {}; return cleanup; });',
    'useEffect(() => { if (x) { return () => {}; } return undefined; });',
    'useLayoutEffect(() => { return isX ? () => {} : undefined; });',
    // the typeof-guard idiom used by useDidUpdate.js: a runtime check on a value
    // that isn\'t statically known to be a function.
    'useEffect(() => { const cleanup = callback(); return typeof cleanup === \'function\' ? cleanup : undefined; });',
    'useEffect(() => { const cleanup = callback(); return typeof cleanup !== \'function\' ? undefined : cleanup; });',
    // not an effect hook at all
    'useMemo(() => { return null; });',
    'useEffect(doSomething);',
    // returning the result of a helper call/identifier is allowed: it can't be verified
    // statically whether the helper returns a cleanup function (e.g. `subscribe` by convention).
    'useEffect(() => subscribe());',
    'useEffect(() => { return callback(); });',
    'useEffect(() => { return someCleanupRef; });',
    // a `let`/`var` binding can be reassigned after its declaration, so it must not be resolved
    // to its initializer (it would otherwise flag this as returning `null`).
    'useEffect(() => { let cleanup = null; if (x) { cleanup = () => {}; } return cleanup; });',
    // same-named `const`s in sibling blocks must not resolve to each other.
    'useEffect(() => { if (x) { const cleanup = subscribe(); return cleanup; } return undefined; });',
    // the `React.useEffect(...)` member-expression form is also checked.
    'React.useEffect(() => { return () => {}; });',
    'React.useMemo(() => { return null; });',
  ],
  invalid: [
    {
      code: 'useEffect(async () => {});',
      errors: [{ messageId: 'asyncEffect' }],
    },
    {
      code: 'useLayoutEffect(async () => {});',
      errors: [{ messageId: 'asyncEffect' }],
    },
    {
      code: 'React.useEffect(async () => {});',
      errors: [{ messageId: 'asyncEffect' }],
    },
    {
      code: 'React.useLayoutEffect(() => { return null; });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => { return null; });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => { if (isFlyoutItem) { return null; } });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => null);',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => { return isX ? cleanup : null; });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => { const cleanup = 1; return cleanup; });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      code: 'useEffect(() => { return {}; });',
      errors: [{ messageId: 'invalidReturn' }],
    },
    {
      // sibling blocks declaring same-named consts must be checked independently: only the
      // `else` branch's `cleanup` is invalid.
      code: 'useEffect(() => { if (x) { const cleanup = subscribe(); return cleanup; } else { const cleanup = null; return cleanup; } });',
      errors: [{ messageId: 'invalidReturn' }],
    },
  ],
});
