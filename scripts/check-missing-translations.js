/* eslint-disable no-console */
// Checks that every translation file is in sync with translation-en.json.
// AI-agnostic: it only checks the result, so translations written by hand, by Claude, or by any other tool all pass.
//
// Usage (from src/ui):
//   node scripts/check-missing-translations.js
// Fails on missing keys or mismatched {{placeholders}} (a renamed placeholder is not interpolated by i18next).
const fs = require('fs');
const path = require('path');
const { flatten, placeholders, readJson } = require('./translation-utils');

const uiRoot = path.join(__dirname, '..');
const i18nFolder = path.join(uiRoot, 'i18n');
const baseFileName = 'translation-en.json';

const run = () => {
  const errors = [];

  // A broken glossary or lock file would otherwise only fail later, inside the translation tooling
  ['translation-glossary.json', 'translation-locked.json'].forEach((name) => readJson(path.join(__dirname, name)));

  const english = flatten(readJson(path.join(i18nFolder, baseFileName)));

  // The English file is the source of truth, so every leaf must be a string
  const nonStringKeys = Object.keys(english).filter((key) => typeof english[key] !== 'string');
  if (nonStringKeys.length) {
    console.error(nonStringKeys.map((key) => `${baseFileName}: "${key}" is not a string`).join('\n'));
    console.error(`\n${nonStringKeys.length} invalid value(s) in ${baseFileName}. Every translation value must be a string.`);
    process.exit(1);
  }

  const languageFiles = fs.readdirSync(i18nFolder)
    .filter((name) => /^translation-.+\.json$/.test(name) && name !== baseFileName)
    .sort();

  for (const fileName of languageFiles) {
    const file = path.join(i18nFolder, fileName);
    const translations = flatten(readJson(file));

    for (const [key, text] of Object.entries(english)) {
      const translated = translations[key];
      // Empty or whitespace-only translations count as missing, unless English itself is empty
      if (typeof translated !== 'string' || (!translated.trim() && text.trim())) {
        errors.push(`${fileName}: missing "${key}"`);
      } else if (placeholders(translated) !== placeholders(text)) {
        errors.push(`${fileName}: "${key}" has placeholders [${placeholders(translated)}], English has [${placeholders(text)}]`);
      }
    }
  }

  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\n${errors.length} i18n problem(s). Update the translation files to match ${baseFileName}.`);
    console.error('With Claude Code you can run /translate-i18n; any other way of translating also passes this check.');
    process.exit(1);
  }

  console.log(`i18n OK: ${languageFiles.length} languages in sync with ${baseFileName}`);
};

run();