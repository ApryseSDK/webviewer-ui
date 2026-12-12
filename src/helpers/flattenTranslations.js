// An entry may be a plain string or an object such as { translation: 'Back', context: 'direction, not the body part' }.
// The context is only for translators, so it is dropped here and i18next receives plain strings.
const isTranslationEntry = (value) => (
  typeof value?.translation === 'string' &&
  Object.keys(value).every((key) => key === 'translation' || key === 'context')
);

// Helper that accepts translation file
// replaces each { translation, context } entry with its translation string and drops the context
// Plain strings and arrays such as datePicker.months pass through unchanged, so files in either format work, including custom ones customers supply.
const flattenTranslations = (data) => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return data;
  }
  // if it is an object containing { translation: string }, return the translation
  if (isTranslationEntry(data)) {
    return data.translation;
  }
  // else get its keys and recursively flatten each value
  return Object.keys(data).reduce((result, key) => {
    result[key] = flattenTranslations(data[key]);
    return result;
  }, {});
};

export default flattenTranslations;
