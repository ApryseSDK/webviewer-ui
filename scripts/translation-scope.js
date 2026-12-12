/* eslint-disable no-console */
// Does the mechanical half of a translation run so the translator (Claude or a person) only translates.
//
// Usage (from src/ui):
//   node scripts/translation-scope.js [--base <git-ref>] [--langs ar,hi] [--keys a.b,c.d] [--all]
//       Prints, as JSON, what needs translating per language. A key is in scope when it is
//         - missing or empty in the language file,
//         - listed in --keys, or every key with --all (new language, full review),
//         - given --base: it uses a glossary term whose value for that language changed since <git-ref>.
//       A key whose English text or context was edited is not put in a language's items. Given --base, it is listed
//       under `editedEnglish` (old and new English, the new `context`, `contextChanged` + `beforeContext` when the
//       context was added, changed or removed, and the languages still holding the old translation) so the
//       caller can judge a typo fix from a change of meaning and pass the real changes back with --keys.
//       Without --langs every existing language file is considered. A --langs code with no file yet (a new language)
//       must already be listed in src/constants/languages.js, which catches typos; --write applies the same check.
//       Large scopes can be read in pages: --limit <n> [--offset <n>] applies to each language's items; each language
//       reports its `total`, so the caller knows how many pages there are.
//   node scripts/translation-scope.js --write <file|-> [--langs ar,hi]
//       Reads { lang: { key: translation } } and merges it into the language files, keeping English key order
//       and each file's existing ending. Rejects unknown keys, changed placeholders, changed leading/trailing
//       whitespace and locked keys (unless the locked key is still missing). Writes nothing if anything is rejected.
// Add --root <dir> to run against another copy of src/ui (used for testing).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { flatten, placeholders, parseJson, readJson } = require('./translation-utils');

const NEIGHBOURS = 3;
// Neighbours keep short labels (tabs, buttons, menu items) grammatically consistent; sentences don't need them
const NEIGHBOUR_MAX_LENGTH = 25;
const LANG_PATTERN = /^[a-z]{2,3}(_[a-z]{2})?$/;
// Inflections of an English glossary term that still name the same concept: Redact -> Redaction, Stamp -> Stamps
const TERM_SUFFIX = '(?:s|es|ed|ing|ion|ions)?';

const parseCount = (text, flag, min) => {
  const value = Number(text);
  if (!Number.isInteger(value) || value < min) {
    throw new Error(`${flag} must be a whole number of at least ${min}`);
  }
  return value;
};

const parseArgs = (argv) => {
  const args = { langs: null, keys: null, all: false, base: null, write: null, limit: null, offset: 0, root: path.join(__dirname, '..') };
  const takeValue = (i, flag) => {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) {
      throw new Error(`${flag} needs a value`);
    }
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case '--all': args.all = true; break;
      case '--base': args.base = takeValue(i++, '--base'); break;
      case '--langs': args.langs = takeValue(i++, '--langs').split(',').filter(Boolean); break;
      case '--keys': args.keys = takeValue(i++, '--keys').split(',').filter(Boolean); break;
      case '--limit': args.limit = parseCount(takeValue(i++, '--limit'), '--limit', 1); break;
      case '--offset': args.offset = parseCount(takeValue(i++, '--offset'), '--offset', 0); break;
      case '--write': args.write = takeValue(i++, '--write'); break;
      case '--root': args.root = path.resolve(takeValue(i++, '--root')); break;
      default: throw new Error(`Unknown argument ${argv[i]}`);
    }
  }
  if (args.base && (args.base.startsWith('-') || /\s/.test(args.base))) {
    throw new Error(`Invalid --base "${args.base}"`);
  }
  (args.langs || []).forEach((lang) => {
    // Language codes become file names, so only accept the shape of real codes
    if (!LANG_PATTERN.test(lang) || lang === 'en') {
      throw new Error(`Invalid language code "${lang}"`);
    }
  });
  return args;
};

const gitShowJson = (root, ref, relativePath) => {
  try {
    const text = execFileSync('git', ['show', `${ref}:./${relativePath}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
    return parseJson(text, `${ref}:${relativePath}`);
  } catch (e) {
    return null; // file does not exist at that ref
  }
};

const setByPath = (obj, key, value) => {
  const parts = key.split('.');
  const last = parts.pop();
  const parent = parts.reduce((node, part) => {
    if (!node[part] || typeof node[part] !== 'object') {
      node[part] = {};
    }
    return node[part];
  }, obj);
  parent[last] = value;
};

// The glossary holds English concepts (Redact, Stamp), matched inside the English text.
// Per-key overrides belong in translation-locked.json instead.
const termMatchesKey = (term, englishText) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}${TERM_SUFFIX}\\b`, 'i').test(englishText);
};

const reorderLike = (target, source) => {
  if (!target || typeof target !== 'object' || !source || typeof source !== 'object') {
    return target;
  }
  const result = {};
  Object.keys(source).forEach((key) => {
    if (key in target) {
      result[key] = reorderLike(target[key], source[key]);
    }
  });
  // Keys the English file doesn't have are kept, after the ones that follow its order
  Object.keys(target).forEach((key) => {
    if (!(key in result)) {
      result[key] = target[key];
    }
  });
  return result;
};

const loadContext = (root) => {
  const i18nDir = path.join(root, 'i18n');
  const scriptsDir = path.join(root, 'scripts');
  const englishRaw = readJson(path.join(i18nDir, 'translation-en.json'));
  const contexts = {};
  const english = flatten(englishRaw, '', {}, contexts);
  const glossaryFile = readJson(path.join(scriptsDir, 'translation-glossary.json'));
  const glossary = { ...glossaryFile };
  delete glossary._about;
  const termNotes = glossary._terms || {};
  delete glossary._terms;
  const locked = readJson(path.join(scriptsDir, 'translation-locked.json'));
  const existingLangs = fs.readdirSync(i18nDir)
    .map((name) => (name.match(/^translation-(.+)\.json$/) || [])[1])
    .filter((lang) => lang && lang !== 'en')
    .sort();
  return { root, i18nDir, englishRaw, english, contexts, glossary, termNotes, locked, existingLangs };
};

// The UI's language picker reads constants/languages.js, so a new language file only makes sense once its code is listed there.
// Without this, a typo such as "dd" would create a stray file that CI then requires to stay in sync.
const assertKnownNewLanguages = (ctx, langs) => {
  const newLangs = langs.filter((lang) => !ctx.existingLangs.includes(lang));
  if (!newLangs.length) {
    return;
  }
  const languagesFile = path.join(ctx.root, 'src', 'constants', 'languages.js');
  const known = new Set([...fs.readFileSync(languagesFile, 'utf8').matchAll(/^\s*\['([a-z_]+)',/gm)].map((match) => match[1]));
  const unknown = newLangs.filter((lang) => !known.has(lang));
  if (unknown.length) {
    throw new Error(`No translation file exists for ${unknown.join(', ')} and the code is not in src/constants/languages.js. Check for a typo, or add the language there first.`);
  }
};

const langFile = (ctx, lang) => path.join(ctx.i18nDir, `translation-${lang}.json`);

const readLang = (ctx, lang) => (fs.existsSync(langFile(ctx, lang)) ? readJson(langFile(ctx, lang)) : {});

// Keys whose English text or context differs from <base>, with the languages whose translation is still the one
// from <base> (a language already updated on this branch is not pending, so a rerun does not flag it again).
const findEditedEnglish = (ctx, base, root, langs, warnings) => {
  const baseRaw = gitShowJson(root, base, 'i18n/translation-en.json');
  if (!baseRaw) {
    warnings.push(`translation-en.json not found at ${base}; edited English strings not checked`);
    return [];
  }
  const baseContexts = {};
  const baseEnglish = flatten(baseRaw, '', {}, baseContexts);
  const englishChanged = (key) => baseEnglish[key] !== ctx.english[key];
  const contextChanged = (key) => (baseContexts[key] || '') !== (ctx.contexts[key] || '');
  const edited = Object.keys(ctx.english).filter((key) => typeof baseEnglish[key] === 'string' && (englishChanged(key) || contextChanged(key)));
  if (!edited.length) {
    return [];
  }
  const current = {};
  const atBase = {};
  langs.forEach((lang) => {
    current[lang] = flatten(readLang(ctx, lang));
    atBase[lang] = flatten(gitShowJson(root, base, `i18n/translation-${lang}.json`) || {});
  });
  return edited.map((key) => {
    const pendingLanguages = langs.filter((lang) => typeof current[lang][key] === 'string' && current[lang][key] === atBase[lang][key]);
    const item = { key, before: baseEnglish[key], after: ctx.english[key], pendingLanguages };
    if (ctx.contexts[key]) {
      item.context = ctx.contexts[key];
    }
    if (contextChanged(key)) {
      // Added, changed or removed context: the old translation may no longer fit the intended sense
      item.contextChanged = true;
      item.beforeContext = baseContexts[key] || '';
    }
    return item;
  }).filter((item) => item.pendingLanguages.length);
};

const computeScope = (args) => {
  const ctx = loadContext(args.root);
  const langs = args.langs || ctx.existingLangs;
  assertKnownNewLanguages(ctx, langs);
  const unknownKeys = (args.keys || []).filter((key) => !Object.hasOwn(ctx.english, key));
  if (unknownKeys.length) {
    throw new Error(`Not in translation-en.json: ${unknownKeys.join(', ')}`);
  }

  const warnings = [];
  let baseGlossary = null;
  if (args.base) {
    const baseGlossaryFile = gitShowJson(args.root, args.base, 'scripts/translation-glossary.json');
    if (baseGlossaryFile) {
      baseGlossary = baseGlossaryFile;
    } else {
      warnings.push(`translation-glossary.json not found at ${args.base}; glossary changes not checked`);
    }
  }

  const editedEnglish = args.base ? findEditedEnglish(ctx, args.base, args.root, langs, warnings) : [];

  const parentOf = (key) => (key.includes('.') ? key.slice(0, key.lastIndexOf('.') + 1) : '');
  const siblingsByParent = new Map();
  Object.keys(ctx.english).forEach((key) => {
    const parent = parentOf(key);
    if (!siblingsByParent.has(parent)) {
      siblingsByParent.set(parent, []);
    }
    siblingsByParent.get(parent).push(key);
  });
  const findNeighbours = (key, text, target) => {
    const neighbours = {};
    if (text.length > NEIGHBOUR_MAX_LENGTH) {
      return neighbours;
    }
    (siblingsByParent.get(parentOf(key)) || [])
      .filter((other) => other !== key && typeof target[other] === 'string' && target[other].trim())
      .slice(0, NEIGHBOURS)
      .forEach((other) => {
        neighbours[ctx.english[other]] = target[other];
      });
    return neighbours;
  };

  const languages = {};
  langs.forEach((lang) => {
    const targetRaw = readLang(ctx, lang);
    const target = flatten(targetRaw);
    const glossaryRow = ctx.glossary[lang] || {};
    const baseRow = baseGlossary ? (baseGlossary[lang] || {}) : null;
    const changedTerms = baseRow
      ? Object.keys(glossaryRow).filter((term) => glossaryRow[term] !== baseRow[term])
      : [];
    const lockedKeys = new Set(ctx.locked[lang] || []);
    const requested = new Set(args.keys || []);

    const items = [];
    Object.entries(ctx.english).forEach(([key, text]) => {
      const reasons = [];
      const current = target[key];
      if (typeof current !== 'string' || (!current.trim() && text.trim())) {
        reasons.push('missing');
      }
      if (args.all) {
        reasons.push('all');
      }
      if (requested.has(key)) {
        reasons.push('requested');
      }
      const matchedTerms = Object.keys(glossaryRow).filter((term) => termMatchesKey(term, text));
      changedTerms.filter((term) => matchedTerms.includes(term)).forEach((term) => reasons.push(`glossary-changed:${term}`));
      if (!reasons.length) {
        return;
      }

      const item = { key, en: text, reasons };
      if (ctx.contexts[key]) {
        item.context = ctx.contexts[key];
      }
      if (typeof current === 'string' && current) {
        item.current = current;
      }
      if (matchedTerms.length) {
        item.glossary = Object.fromEntries(matchedTerms.map((term) => [term, glossaryRow[term]]));
      }
      if (lockedKeys.has(key)) {
        item.locked = true;
      }
      items.push(item);
    });
    const page = args.limit ? items.slice(args.offset, args.offset + args.limit) : items.slice(args.offset);
    page.forEach((item) => {
      const neighbours = findNeighbours(item.key, item.en, target);
      if (Object.keys(neighbours).length) {
        item.neighbours = neighbours;
      }
    });
    languages[lang] = { total: items.length, items: page };
  });

  return { base: args.base, warnings, termNotes: ctx.termNotes, editedEnglish, languages };
};

const writeTranslations = (args) => {
  const ctx = loadContext(args.root);
  const input = parseJson(args.write === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(args.write, 'utf8'), 'the input');
  assertKnownNewLanguages(ctx, Object.keys(input).filter((lang) => LANG_PATTERN.test(lang) && lang !== 'en'));
  const errors = [];
  const merged = {};

  Object.entries(input).forEach(([lang, entries]) => {
    if (!LANG_PATTERN.test(lang) || lang === 'en') {
      errors.push(`${lang}: not a valid language code`);
      return;
    }
    if (args.langs && !args.langs.includes(lang)) {
      errors.push(`${lang}: not in --langs`);
      return;
    }
    const targetRaw = readLang(ctx, lang);
    const target = flatten(targetRaw);
    const lockedKeys = new Set(ctx.locked[lang] || []);
    let accepted = 0;
    Object.entries(entries || {}).forEach(([key, text]) => {
      const label = `${lang}: "${key}"`;
      if (!Object.hasOwn(ctx.english, key)) {
        errors.push(`${label} is not in translation-en.json`);
      } else if (typeof text !== 'string' || !text.trim()) {
        errors.push(`${label} must be a non-empty string`);
      } else if (placeholders(text) !== placeholders(ctx.english[key])) {
        errors.push(`${label} has placeholders [${placeholders(text)}], English has [${placeholders(ctx.english[key])}]`);
      } else if (text.match(/^\s*/)[0] !== ctx.english[key].match(/^\s*/)[0] || text.match(/\s*$/)[0] !== ctx.english[key].match(/\s*$/)[0]) {
        errors.push(`${label} must keep English's leading and trailing whitespace`);
      } else if (lockedKeys.has(key) && typeof target[key] === 'string' && target[key].trim()) {
        errors.push(`${label} is locked in translation-locked.json`);
      } else {
        setByPath(targetRaw, key, text);
        accepted++;
      }
    });
    merged[lang] = { targetRaw, accepted };
  });

  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\n${errors.length} problem(s); nothing was written.`);
    process.exit(1);
  }

  const englishEnding = fs.readFileSync(path.join(ctx.i18nDir, 'translation-en.json'), 'utf8').endsWith('\n') ? '\n' : '';
  Object.entries(merged).forEach(([lang, { targetRaw, accepted }]) => {
    const file = langFile(ctx, lang);
    // Keep the ending the file already has; a new file follows English
    const ending = fs.existsSync(file) ? (fs.readFileSync(file, 'utf8').endsWith('\n') ? '\n' : '') : englishEnding;
    fs.writeFileSync(file, `${JSON.stringify(reorderLike(targetRaw, ctx.englishRaw), null, 2)}${ending}`);
    console.log(`${lang}: wrote ${accepted} translation(s)`);
  });
};

const main = () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.write) {
    writeTranslations(args);
  } else {
    console.log(JSON.stringify(computeScope(args), null, 2));
  }
};

try {
  main();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
