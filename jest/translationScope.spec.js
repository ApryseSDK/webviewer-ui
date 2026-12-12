/**
 * Runs scripts/translation-scope.js as a CLI against throwaway copies of src/ui (--root), because the
 * script's contract is its JSON output, its written files and its exit code.
 * Lives here, not next to the script, because jest.config.js ignores src/ui/scripts.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'translation-scope.js');

const ENGLISH = {
  tool: {
    pan: { translation: 'Pan', context: 'hand tool to drag the page around (not cookware)' },
    stamp: 'Rubber Stamps',
    panel: 'Panel',
    redaction: 'Redaction'
  },
  count: '{{count}} results',
  ofText: ' of ',
  datePicker: { months: ['January', 'February'] }
};

const GLOSSARY = {
  _about: 'test glossary',
  _terms: { Stamp: 'a rubber stamp (not a postage stamp)', Pan: 'hand tool to drag the page', Redact: 'black out content' },
  he: { Stamp: 'חותמת', Pan: 'הזזה', Redact: 'השחרה' },
  de: { Stamp: 'Stempel', Pan: 'Verschieben', Redact: 'Schwärzen' }
};

const roots = [];

// Writes JSON like the real files: 2-space indent, unescaped unicode.
const writeJson = (file, data, ending = '') => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + ending);
};

const makeRoot = ({ languages = {}, glossary = GLOSSARY, locked = {}, english = ENGLISH } = {}) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'translation-scope-'));
  roots.push(root);
  writeJson(path.join(root, 'i18n', 'translation-en.json'), english);
  Object.entries(languages).forEach(([lang, data]) => {
    writeJson(path.join(root, 'i18n', `translation-${lang}.json`), data, '\n');
  });
  writeJson(path.join(root, 'scripts', 'translation-glossary.json'), glossary);
  writeJson(path.join(root, 'scripts', 'translation-locked.json'), locked);
  // Languages the UI offers; a language without a file yet must be listed here
  const languagesFile = path.join(root, 'src', 'constants', 'languages.js');
  fs.mkdirSync(path.dirname(languagesFile), { recursive: true });
  fs.writeFileSync(languagesFile, "const Languages = [\n  ['en', 'English'],\n  ['de', 'Deutsch'],\n  ['fr', 'Français'],\n  ['he', 'עברית'],\n];\n");
  return root;
};

const run = (root, args, input) => {
  const result = spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], { encoding: 'utf8', input });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

const scope = (root, args = []) => {
  const result = run(root, args);
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  return JSON.parse(result.stdout);
};

const itemsByKey = (output, lang) => Object.fromEntries(output.languages[lang].items.map((item) => [item.key, item]));

const readLang = (root, lang) => fs.readFileSync(path.join(root, 'i18n', `translation-${lang}.json`), 'utf8');

const git = (root, ...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: 'ignore' });

const commitAll = (root) => {
  git(root, 'init', '-q');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'base');
};

// A fully translated Hebrew file, so tests only differ from "in sync" by what they change
const fullHebrew = () => ({
  tool: { pan: 'הזזה', stamp: 'חותמות', panel: 'לוח', redaction: 'השחרה' },
  count: '{{count}} תוצאות',
  ofText: ' מתוך ',
  datePicker: { months: { 0: 'ינואר', 1: 'פברואר' } }
});

afterEach(() => {
  roots.splice(0).forEach((root) => fs.rmSync(root, { recursive: true, force: true }));
});

describe('translation-scope: finding the work', () => {
  it('should report nothing for a language that is fully translated', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    expect(scope(root).languages.he.items).toEqual([]);
  });

  it('should report missing, empty and whitespace-only translations with English text, context and neighbours', () => {
    const he = fullHebrew();
    delete he.tool.pan;
    he.tool.stamp = '   ';
    he.count = '';
    const items = itemsByKey(scope(makeRoot({ languages: { he } })), 'he');

    expect(Object.keys(items).sort()).toEqual(['count', 'tool.pan', 'tool.stamp']);
    expect(items['tool.pan']).toMatchObject({
      en: 'Pan',
      reasons: ['missing'],
      context: 'hand tool to drag the page around (not cookware)'
    });
    // Neighbours are sibling keys that are already translated, keyed by their English text
    expect(items['tool.pan'].neighbours).toEqual({ Panel: 'לוח', Redaction: 'השחרה' });
  });

  it('should treat an array in English as present when the language file stores it as an object', () => {
    const he = fullHebrew();
    expect(scope(makeRoot({ languages: { he } })).languages.he.items).toEqual([]);

    delete he.datePicker.months[1];
    const items = itemsByKey(scope(makeRoot({ languages: { he } })), 'he');
    expect(Object.keys(items)).toEqual(['datePicker.months.1']);
    expect(items['datePicker.months.1'].en).toBe('February');
  });

  it('should treat every key as missing for a language that has no file yet', () => {
    const output = scope(makeRoot({ languages: { he: fullHebrew() } }), ['--langs', 'fr']);
    expect(output.languages.fr.items.map((item) => item.key)).toEqual(
      ['tool.pan', 'tool.stamp', 'tool.panel', 'tool.redaction', 'count', 'ofText', 'datePicker.months.0', 'datePicker.months.1']
    );
  });

  it('should limit the output to --langs', () => {
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew() } });
    expect(Object.keys(scope(root, ['--langs', 'de']).languages)).toEqual(['de']);
    expect(Object.keys(scope(root).languages)).toEqual(['de', 'he']);
  });

  it('should add --keys even when they are already translated, and fail on a key English does not have', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const items = itemsByKey(scope(root, ['--keys', 'tool.pan']), 'he');
    expect(items['tool.pan']).toMatchObject({ reasons: ['requested'], current: 'הזזה' });

    const result = run(root, ['--keys', 'tool.nope']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('tool.nope');
  });

  it('should put every key in scope with --all', () => {
    const output = scope(makeRoot({ languages: { he: fullHebrew() } }), ['--all']);
    expect(output.languages.he.items).toHaveLength(8);
    expect(output.languages.he.items.every((item) => item.reasons.includes('all'))).toBe(true);
  });

  it('should flag locked keys and attaches the glossary terms that apply to a key', () => {
    const root = makeRoot({ languages: { he: fullHebrew() }, locked: { he: ['tool.pan'] } });
    const items = itemsByKey(scope(root, ['--all']), 'he');

    expect(items['tool.pan'].locked).toBe(true);
    expect(items['tool.stamp'].locked).toBeUndefined();
    expect(items['tool.pan'].glossary).toEqual({ Pan: 'הזזה' });
    // "Rubber Stamps" and "Redaction" are inflections of Stamp and Redact
    expect(items['tool.stamp'].glossary).toEqual({ Stamp: 'חותמת' });
    expect(items['tool.redaction'].glossary).toEqual({ Redact: 'השחרה' });
    // "Panel" is a different word from "Pan"
    expect(items['tool.panel'].glossary).toBeUndefined();
  });

  it('should page the items with --limit and --offset while reporting the total', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const keys = (output) => output.languages.he.items.map((item) => item.key);

    const first = scope(root, ['--all', '--limit', '3']);
    const second = scope(root, ['--all', '--limit', '3', '--offset', '3']);
    const rest = scope(root, ['--all', '--offset', '6']);

    expect([first, second, rest].map((output) => output.languages.he.total)).toEqual([8, 8, 8]);
    expect([...keys(first), ...keys(second), ...keys(rest)]).toEqual(keys(scope(root, ['--all'])));
    expect(keys(first)).toHaveLength(3);
    expect(keys(rest)).toHaveLength(2);
  });

  it.each([
    ['--limit', '0', '--limit must be a whole number of at least 1'],
    ['--limit', '-1', '--limit must be a whole number of at least 1'],
    ['--limit', '1.5', '--limit must be a whole number of at least 1'],
    ['--limit', 'abc', '--limit must be a whole number of at least 1'],
    ['--offset', '-1', '--offset must be a whole number of at least 0'],
    ['--offset', '1.5', '--offset must be a whole number of at least 0']
  ])('should reject %s %s as not a whole number', (flag, value, message) => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const result = run(root, ['--all', flag, value]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });

  it.each([
    [['--bogus'], 'Unknown argument --bogus'],
    [['--langs', '../x'], 'Invalid language code "../x"'],
    [['--langs', 'en'], 'Invalid language code "en"'],
    [['--langs'], '--langs needs a value']
  ])('should reject the arguments %j', (argv, message) => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const result = run(root, argv);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });
});

describe('translation-scope: language codes without a file', () => {
  it('should reject a code that is not in languages.js when scoping', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const result = run(root, ['--langs', 'dd']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('not in src/constants/languages.js');
  });

  it('should not create a file for a code that is not in languages.js', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const result = run(root, ['--write', '-'], JSON.stringify({ dd: { 'tool.pan': 'x' } }));
    expect(result.status).toBe(1);
    expect(fs.existsSync(path.join(root, 'i18n', 'translation-dd.json'))).toBe(false);
  });

  it('should create a file for a new code that is listed in languages.js', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const result = run(root, ['--write', '-'], JSON.stringify({ fr: { 'tool.pan': 'Panoramique' } }));
    expect(result.status).toBe(0);
    expect(fs.existsSync(path.join(root, 'i18n', 'translation-fr.json'))).toBe(true);
  });
});

describe('translation-scope: glossary changes since --base', () => {
  const changeAfterCommit = (root, mutate) => {
    commitAll(root);
    mutate();
  };

  it('should not flag a key just because its English text changed; that is retranslated with --keys', () => {
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew() } });
    changeAfterCommit(root, () => {
      writeJson(path.join(root, 'i18n', 'translation-en.json'), { ...ENGLISH, count: '{{count}} matches', ofText: ' out of ' });
    });

    const output = scope(root, ['--base', 'HEAD']);
    expect(output.languages.he.items).toEqual([]);
    expect(output.languages.de.items).toEqual([]);
    expect(itemsByKey(scope(root, ['--keys', 'count']), 'he').count.reasons).toEqual(['requested']);
  });

  it('should list keys with edited English in editedEnglish with before, after and the languages still pending', () => {
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew() } });
    changeAfterCommit(root, () => {
      writeJson(path.join(root, 'i18n', 'translation-en.json'), { ...ENGLISH, count: '{{count}} matches', ofText: ' out of ' });
    });

    const { editedEnglish } = scope(root, ['--base', 'HEAD']);
    expect(editedEnglish).toEqual([
      { key: 'count', before: '{{count}} results', after: '{{count}} matches', pendingLanguages: ['de', 'he'] },
      { key: 'ofText', before: ' of ', after: ' out of ', pendingLanguages: ['de', 'he'] }
    ]);
  });

  it('should leave a language out of pendingLanguages once it is retranslated on the branch, or when it has no translation for the key', () => {
    const fr = fullHebrew();
    delete fr.count;
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew(), fr } });
    changeAfterCommit(root, () => {
      writeJson(path.join(root, 'i18n', 'translation-en.json'), { ...ENGLISH, count: '{{count}} matches', ofText: ' out of ' });
      // de already got the new count on this branch; ofText is still the old translation
      writeJson(path.join(root, 'i18n', 'translation-de.json'), { ...fullHebrew(), count: '{{count}} Treffer' }, '\n');
    });

    const edited = Object.fromEntries(scope(root, ['--base', 'HEAD']).editedEnglish.map((item) => [item.key, item]));
    // fr has no count, so the missing-translation scan owns it, not editedEnglish
    expect(edited.count.pendingLanguages).toEqual(['he']);
    expect(edited.ofText.pendingLanguages).toEqual(['de', 'fr', 'he']);
  });

  it('should drop a key from editedEnglish once every language has been retranslated', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    changeAfterCommit(root, () => {
      writeJson(path.join(root, 'i18n', 'translation-en.json'), { ...ENGLISH, count: '{{count}} matches' });
      writeJson(path.join(root, 'i18n', 'translation-he.json'), { ...fullHebrew(), count: '{{count}} התאמות' }, '\n');
    });

    expect(scope(root, ['--base', 'HEAD']).editedEnglish).toEqual([]);
  });

  it('should list a key in editedEnglish when only its context was added, changed or removed', () => {
    const root = makeRoot({
      languages: { he: fullHebrew() },
      english: { ...ENGLISH, ofText: { translation: ' of ', context: 'old note' }, count: { translation: '{{count}} results', context: 'plain' } },
    });
    changeAfterCommit(root, () => {
      writeJson(path.join(root, 'i18n', 'translation-en.json'), {
        ...ENGLISH,
        ofText: { translation: ' of ', context: 'new note' },
        count: '{{count}} results',
        tool: { ...ENGLISH.tool, stamp: { translation: ENGLISH.tool.stamp, context: 'rubber stamp tool' } },
      });
    });

    const edited = Object.fromEntries(scope(root, ['--base', 'HEAD']).editedEnglish.map((item) => [item.key, item]));
    expect(edited.ofText).toMatchObject({ contextChanged: true, beforeContext: 'old note', context: 'new note' });
    expect(edited.count).toMatchObject({ contextChanged: true, beforeContext: 'plain' });
    expect(edited.count.context).toBeUndefined();
    expect(edited['tool.stamp']).toMatchObject({ contextChanged: true, beforeContext: '', context: 'rubber stamp tool' });
  });

  it('should flag only the keys that use a glossary term whose value changed for that language', () => {
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew() } });
    changeAfterCommit(root, () => {
      const glossary = JSON.parse(JSON.stringify(GLOSSARY));
      glossary.he.Stamp = 'חותמת חדשה';
      writeJson(path.join(root, 'scripts', 'translation-glossary.json'), glossary);
    });

    const output = scope(root, ['--base', 'HEAD']);
    expect(itemsByKey(output, 'he')['tool.stamp'].reasons).toEqual(['glossary-changed:Stamp']);
    expect(Object.keys(itemsByKey(output, 'he'))).toEqual(['tool.stamp']);
    expect(output.languages.de.items).toEqual([]);
  });

  it('should flag keys for a newly added glossary term', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    changeAfterCommit(root, () => {
      const glossary = JSON.parse(JSON.stringify(GLOSSARY));
      delete glossary.he.Pan;
      writeJson(path.join(root, 'scripts', 'translation-glossary.json'), glossary);
      git(root, 'commit', '-q', '-am', 'drop Pan');
      writeJson(path.join(root, 'scripts', 'translation-glossary.json'), GLOSSARY);
    });
    expect(itemsByKey(scope(root, ['--base', 'HEAD']), 'he')['tool.pan'].reasons).toEqual(['glossary-changed:Pan']);
  });

  it('should warn instead of failing when the glossary does not exist at the base ref', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    commitAll(root);
    git(root, 'rm', '-q', '--cached', 'scripts/translation-glossary.json');
    git(root, 'commit', '-q', '-m', 'no glossary');

    const output = scope(root, ['--base', 'HEAD']);
    expect(output.warnings).toEqual([expect.stringContaining('translation-glossary.json not found')]);
    expect(output.languages.he.items).toEqual([]);
  });

  it('should reject a --base that could be read as a git option', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    expect(run(root, ['--base', '-p']).status).toBe(1);
    expect(run(root, ['--base', '--output=x']).status).toBe(1);
  });
});

describe('translation-scope: --write', () => {
  const write = (root, translations, args = []) => run(root, ['--write', '-', ...args], JSON.stringify(translations));

  it('should merge translations in English key order, 2-space indented, unescaped, keeping the file ending', () => {
    const he = fullHebrew();
    delete he.tool.pan;
    // Written out of English order, to prove the order is restored
    const root = makeRoot({ languages: { he: { count: he.count, tool: he.tool, ofText: he.ofText, datePicker: he.datePicker } } });

    const result = write(root, { he: { 'tool.pan': 'הזזה' } });
    expect(result.status).toBe(0);

    const text = readLang(root, 'he');
    expect(text.endsWith('\n')).toBe(true);
    expect(text).toContain('הזזה');
    expect(text).not.toContain('\\u');
    expect(JSON.parse(text)).toEqual(fullHebrew());
    expect(Object.keys(JSON.parse(text))).toEqual(['tool', 'count', 'ofText', 'datePicker']);
    expect(Object.keys(JSON.parse(text).tool)).toEqual(['pan', 'stamp', 'panel', 'redaction']);
  });

  it('should leave a file that is already in sync byte-for-byte identical, whether or not it ends with a newline', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    writeJson(path.join(root, 'i18n', 'translation-de.json'), fullHebrew(), '');
    const before = { he: readLang(root, 'he'), de: readLang(root, 'de') };

    expect(write(root, { he: { 'tool.pan': 'הזזה' }, de: { 'tool.pan': 'הזזה' } }).status).toBe(0);
    expect(readLang(root, 'he')).toBe(before.he);
    expect(readLang(root, 'de')).toBe(before.de);
  });

  it('should write arrays under index keys and create a new language file that follows the English ending', () => {
    const root = makeRoot();
    expect(write(root, { fr: { 'datePicker.months.0': 'janvier', 'tool.stamp': 'Tampons' } }).status).toBe(0);
    expect(JSON.parse(readLang(root, 'fr'))).toEqual({ tool: { stamp: 'Tampons' }, datePicker: { months: { 0: 'janvier' } } });
    // makeRoot writes translation-en.json without a trailing newline
    expect(readLang(root, 'fr').endsWith('}')).toBe(true);
  });

  it('should read the translations from a file as well as from stdin', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    const input = path.join(root, 'input.json');
    writeJson(input, { he: { count: '{{count}} תוצאות חדשות' } });
    expect(run(root, ['--write', input]).status).toBe(0);
    expect(JSON.parse(readLang(root, 'he')).count).toBe('{{count}} תוצאות חדשות');
  });

  it.each([
    ['a key English does not have', { 'tool.nope': 'x' }, 'tool.nope'],
    ['a changed placeholder name', { count: '{{amount}} תוצאות' }, 'placeholders'],
    ['a dropped placeholder', { count: 'תוצאות' }, 'placeholders'],
    ['lost leading and trailing whitespace', { ofText: 'מתוך' }, 'whitespace'],
    ['an empty translation', { 'tool.pan': '  ' }, 'non-empty']
  ])('should reject %s and write nothing, not even the valid entries', (name, bad, message) => {
    const root = makeRoot({ languages: { he: fullHebrew(), de: fullHebrew() } });
    const before = { he: readLang(root, 'he'), de: readLang(root, 'de') };

    const result = write(root, { he: { 'tool.stamp': 'חותמת תקפה', ...bad }, de: { 'tool.pan': 'Verschieben' } });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
    expect(readLang(root, 'he')).toBe(before.he);
    expect(readLang(root, 'de')).toBe(before.de);
  });

  it('should reject invalid language codes and languages outside --langs', () => {
    const root = makeRoot({ languages: { he: fullHebrew() } });
    expect(write(root, { '../evil': { 'tool.pan': 'x' } }).status).toBe(1);
    expect(write(root, { en: { 'tool.pan': 'x' } }).status).toBe(1);
    expect(write(root, { he: { 'tool.pan': 'x' } }, ['--langs', 'de']).status).toBe(1);
    expect(fs.readdirSync(path.join(root, 'i18n')).sort()).toEqual(['translation-en.json', 'translation-he.json']);
  });

  it('should refuse to overwrite a locked key that has a value, but fill one that is missing', () => {
    const he = fullHebrew();
    const root = makeRoot({ languages: { he }, locked: { he: ['tool.pan', 'tool.stamp'] } });
    const locked = write(root, { he: { 'tool.pan': 'שונה' } });
    expect(locked.status).toBe(1);
    expect(locked.stderr).toContain('locked');
    expect(JSON.parse(readLang(root, 'he')).tool.pan).toBe('הזזה');

    delete he.tool.stamp;
    writeJson(path.join(root, 'i18n', 'translation-he.json'), he, '\n');
    expect(write(root, { he: { 'tool.stamp': 'חותמת' } }).status).toBe(0);
    expect(JSON.parse(readLang(root, 'he')).tool.stamp).toBe('חותמת');
  });

  it('should keep keys that only the language file has, after the ones that follow English', () => {
    const he = { ...fullHebrew(), legacy: 'ישן' };
    const root = makeRoot({ languages: { he } });
    expect(write(root, { he: { 'tool.pan': 'הזזה' } }).status).toBe(0);
    expect(Object.keys(JSON.parse(readLang(root, 'he'))).pop()).toBe('legacy');
  });
});

describe('translation-glossary.json and translation-locked.json: the checked-in files', () => {
  const { flatten, readJson } = require('../scripts/translation-utils');
  const scriptsDir = path.join(__dirname, '..', 'scripts');
  const i18nDir = path.join(__dirname, '..', 'i18n');
  const glossary = readJson(path.join(scriptsDir, 'translation-glossary.json'));
  const locked = readJson(path.join(scriptsDir, 'translation-locked.json'));
  const englishKeys = new Set(Object.keys(flatten(readJson(path.join(i18nDir, 'translation-en.json')), '', {}, {})));
  const glossaryLangs = Object.keys(glossary).filter((key) => !key.startsWith('_'));
  const hasFile = (lang) => fs.existsSync(path.join(i18nDir, `translation-${lang}.json`));

  it('should only lock keys that exist in translation-en.json, for languages that have a file', () => {
    const problems = Object.entries(locked).flatMap(([lang, keys]) => [
      ...(hasFile(lang) ? [] : [`${lang}: no translation-${lang}.json`]),
      ...keys.filter((key) => !englishKeys.has(key)).map((key) => `${lang}: ${key} is not in translation-en.json`)
    ]);
    expect(problems).toEqual([]);
  });

  it('should have a translation file for every glossary language', () => {
    expect(glossaryLangs.filter((lang) => !hasFile(lang))).toEqual([]);
  });

  it('should not have glossary rows for terms that are not in _terms', () => {
    const terms = Object.keys(glossary._terms);
    const problems = glossaryLangs.flatMap((lang) =>
      Object.keys(glossary[lang]).filter((term) => !terms.includes(term)).map((term) => `${lang}: ${term} is not in _terms`)
    );
    expect(problems).toEqual([]);
  });
});
