// Helpers shared by check-missing-translations.js and translation-scope.js.
const fs = require('fs');

// A value is either a plain string or { translation, context }; context is for translators only.
const isTranslationEntry = (value) => (
  typeof value?.translation === 'string' &&
  Object.keys(value).every((key) => key === 'translation' || key === 'context')
);

// { 'a.b.c': 'text' } with { translation, context } entries reduced to their translation.
// Arrays flatten to index keys because language files store e.g. datePicker.months as { "0": ... },
// which i18next treats the same as the English array.
// When `contexts` is passed, it is filled with { 'a.b.c': 'context' } for entries that have one.
const flatten = (data, prefix = '', result = {}, contexts = null) => {
  for (const [key, value] of Object.entries(data)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (isTranslationEntry(value)) {
      result[fullKey] = value.translation;
      if (contexts && typeof value.context === 'string') {
        contexts[fullKey] = value.context;
      }
    } else if (value && typeof value === 'object') {
      flatten(value, fullKey, result, contexts);
    } else {
      result[fullKey] = value;
    }
  }
  return result;
};

// i18next interpolation, e.g. {{count}}; whitespace inside the braces doesn't matter to i18next
const placeholders = (text) => (text.match(/{{\s*[^{}]+?\s*}}/g) || []).map((p) => p.replace(/\s/g, '')).sort().join(',');

const parseJson = (text, source) => {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`Failed to parse ${source}: ${e.message}`);
  }
};

const readJson = (file) => parseJson(fs.readFileSync(file, 'utf8'), file);

module.exports = { isTranslationEntry, flatten, placeholders, parseJson, readJson };
