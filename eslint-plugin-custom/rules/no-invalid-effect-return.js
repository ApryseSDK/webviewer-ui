const visitorKeys = require('eslint-visitor-keys');

const EFFECT_HOOK_NAMES = new Set(['useEffect', 'useLayoutEffect']);
const FUNCTION_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
// A CallExpression/MemberExpression/Identifier return value can't be classified statically (it
// may be a helper that itself returns a cleanup function, e.g. `return subscribe(...)`), so this
// rule only flags return values that are unambiguously not a function: literals (`return null`),
// object/array literals, and the implicit Promise returned by an async effect callback.
const DEFINITELY_INVALID_TYPES = new Set(['Literal', 'ObjectExpression', 'ArrayExpression', 'TemplateLiteral']);

// Matches both `useEffect(...)` and the `React.useEffect(...)` member-expression form.
function getHookName(callee) {
  if (callee.type === 'Identifier') {
    return callee.name;
  }

  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name;
  }

  return null;
}

// React 17 only invoked an effect's return value when it was a function; React 18+ calls any
// non-undefined return value as the cleanup, so an effect must not unambiguously return a
// non-function value.
function isUndefinedIdentifier(node) {
  return node.type === 'Identifier' && node.name === 'undefined';
}

// Recognizes `typeof x === 'function' ? x : undefined` (and the `!==`/swapped-branches form) as
// definitely valid, regardless of what the branches resolve to: the runtime check guarantees the
// returned value is safe.
function isTypeofFunctionGuard(node) {
  const { test, consequent, alternate } = node;
  if (test.type !== 'BinaryExpression' || (test.operator !== '===' && test.operator !== '!==')) {
    return false;
  }

  const [left, right] = [test.left, test.right];
  let typeofArg = null;
  let literalSide = null;
  if (left.type === 'UnaryExpression' && left.operator === 'typeof') {
    typeofArg = left.argument;
    literalSide = right;
  } else if (right.type === 'UnaryExpression' && right.operator === 'typeof') {
    typeofArg = right.argument;
    literalSide = left;
  }

  if (typeofArg?.type !== 'Identifier' || literalSide?.type !== 'Literal' || literalSide.value !== 'function') {
    return false;
  }

  const functionBranch = test.operator === '===' ? consequent : alternate;
  const otherBranch = test.operator === '===' ? alternate : consequent;

  return functionBranch.type === 'Identifier' && functionBranch.name === typeofArg.name && !isDefinitelyInvalidReturnValue(otherBranch, resolveNothing);
}

function resolveNothing() {
  return undefined;
}

function isDefinitelyInvalidReturnValue(node, resolve) {
  if (!node || isUndefinedIdentifier(node) || FUNCTION_TYPES.has(node.type)) {
    return false;
  }

  if (node.type === 'ConditionalExpression') {
    if (isTypeofFunctionGuard(node)) {
      return false;
    }
    return isDefinitelyInvalidReturnValue(node.consequent, resolve) || isDefinitelyInvalidReturnValue(node.alternate, resolve);
  }

  if (node.type === 'LogicalExpression') {
    return isDefinitelyInvalidReturnValue(node.left, resolve) || isDefinitelyInvalidReturnValue(node.right, resolve);
  }

  if (node.type === 'Identifier') {
    const init = resolve(node.name);
    return init !== undefined && isDefinitelyInvalidReturnValue(init, resolve);
  }

  return DEFINITELY_INVALID_TYPES.has(node.type);
}

function resolveInScopeChain(scopeChain, name) {
  for (let i = scopeChain.length - 1; i >= 0; i--) {
    if (scopeChain[i].has(name)) {
      return scopeChain[i].get(name);
    }
  }
  return undefined;
}

// Walks top-level `return` statements reachable from the effect callback body without crossing
// into a nested function's own scope, validating each one as it's found. Only `const` bindings
// are tracked for identifier resolution, scoped per block: a `let`/`var` binding can be
// reassigned after its declaration (e.g. `let cleanup = null; if (x) { cleanup = fn; }`), so
// resolving it to its initializer would be wrong, and a flat (non-block-scoped) map would let
// same-named `const`s in sibling blocks resolve to each other's value.
function walkEffectBody(node, root, scopeChain, onReturn) {
  if (!node || typeof node.type !== 'string') {
    return;
  }

  if (node.type === 'ReturnStatement') {
    onReturn(node, (name) => resolveInScopeChain(scopeChain, name));
    return;
  }

  let nextChain = scopeChain;
  if (node.type === 'BlockStatement' || node.type === 'CatchClause') {
    nextChain = scopeChain.concat([new Map()]);
  }

  if (node.type === 'VariableDeclaration' && node.kind === 'const') {
    node.declarations.forEach((declarator) => {
      if (declarator.id.type === 'Identifier') {
        nextChain[nextChain.length - 1].set(declarator.id.name, declarator.init);
      }
    });
  }

  if (FUNCTION_TYPES.has(node.type) && node !== root) {
    return;
  }

  const keys = visitorKeys.KEYS[node.type] || [];
  for (const key of keys) {
    const value = node[key];
    if (Array.isArray(value)) {
      value.forEach((child) => walkEffectBody(child, root, nextChain, onReturn));
    } else if (value && typeof value.type === 'string') {
      walkEffectBody(value, root, nextChain, onReturn);
    }
  }
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'disallow useEffect/useLayoutEffect callbacks that unambiguously return a non-function, non-undefined value',
      category: 'Possible Errors',
      recommended: true,
    },
    messages: {
      asyncEffect: '{{hook}} callbacks must not be async: an async function always returns a Promise, which React 18+ calls as the cleanup function.',
      invalidReturn: '{{hook}} callbacks must return a cleanup function or nothing. React 18+ calls any other non-undefined return value as the cleanup, which throws at runtime.',
    },
    schema: [],
  },

  create(context) {
    return {
      CallExpression(node) {
        const hookName = getHookName(node.callee);

        if (!EFFECT_HOOK_NAMES.has(hookName)) {
          return;
        }

        const effectFn = node.arguments[0];
        if (!effectFn || !FUNCTION_TYPES.has(effectFn.type)) {
          return;
        }

        if (effectFn.async) {
          context.report({ node: effectFn, messageId: 'asyncEffect', data: { hook: hookName } });
          return;
        }

        if (effectFn.body.type !== 'BlockStatement') {
          // Implicit-return arrow, e.g. useEffect(() => null);
          if (isDefinitelyInvalidReturnValue(effectFn.body, resolveNothing)) {
            context.report({ node: effectFn.body, messageId: 'invalidReturn', data: { hook: hookName } });
          }
          return;
        }

        walkEffectBody(effectFn.body, effectFn, [], (returnStatement, resolve) => {
          if (isDefinitelyInvalidReturnValue(returnStatement.argument, resolve)) {
            context.report({ node: returnStatement, messageId: 'invalidReturn', data: { hook: hookName } });
          }
        });
      },
    };
  },
};
