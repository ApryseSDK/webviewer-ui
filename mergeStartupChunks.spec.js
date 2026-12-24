const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const STATIC_IMPORT = /(?:from|import)\s*["'`](\.\/[^"'`]+)["'`]/g;
const DYNAMIC_IMPORT = /import\(["'`](\.\/[^"'`]+)["'`]\)/g;

const runFixture = (mode, rootDir) => {
  const output = execFileSync(process.execPath, [path.join(__dirname, 'jest', 'runMergeFixture.js'), mode, rootDir], { encoding: 'utf8' });
  return JSON.parse(output);
};

const buildFixture = (rootDir, sources) => {
  const srcDir = path.join(rootDir, 'src');
  fs.mkdirSync(srcDir, { recursive: true });
  Object.entries(sources).forEach(([name, content]) => fs.writeFileSync(path.join(srcDir, name), content));
  runFixture('build', rootDir);
  return { srcDir, outDir: path.join(rootDir, 'build') };
};

const merge = (rootDir) => runFixture('merge', rootDir);

const readEntry = (outDir) => fs.readFileSync(path.join(outDir, 'webviewer-ui.min.js'), 'utf8');
const importsOf = (code, pattern) => [...code.matchAll(pattern)].map((match) => match[1]);
const listJsFiles = (outDir) => {
  const chunksDir = path.join(outDir, 'chunks');
  return [path.join(outDir, 'webviewer-ui.min.js'), ...fs.readdirSync(chunksDir).filter((file) => file.endsWith('.js')).map((file) => path.join(chunksDir, file))];
};

// entry loads two modules at startup and each is also needed by one lazy feature, so esbuild emits a shared chunk for each.
const SHARED_BY_LAZY_FEATURES = {
  'shared-a.js': 'export const a = () => "shared-a-" + Math.random();',
  'shared-b.js': 'export const b = () => "shared-b-" + Math.random();',
  'lazy-a.js': 'import { a } from "./shared-a.js"; export default () => a() + "lazy-a";',
  'lazy-b.js': 'import { b } from "./shared-b.js"; export default () => b() + "lazy-b";',
  'entry.js': `
    import { a } from "./shared-a.js";
    import { b } from "./shared-b.js";
    window.startup = () => a() + b();
    window.openA = () => import("./lazy-a.js");
    window.openB = () => import("./lazy-b.js");
  `,
};

describe('mergeStartupChunks', () => {
  let rootDir;

  beforeEach(() => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-startup-chunks-'));
  });

  afterEach(() => {
    fs.rmSync(rootDir, { recursive: true, force: true });
  });

  it('should replace the chunks the entry imports at startup with a single chunk', () => {
    const { outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);
    expect(importsOf(readEntry(outDir), STATIC_IMPORT)).toHaveLength(2);

    const { merged } = merge(rootDir);

    expect(merged).toBe(2);
    const startupImports = importsOf(readEntry(outDir), STATIC_IMPORT);
    expect(startupImports).toHaveLength(1);
    expect(startupImports[0]).toMatch(/startup-/);
  });

  it('should keep lazy features as separate chunks that are still imported on demand', () => {
    const { outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);

    merge(rootDir);

    const lazyImports = importsOf(readEntry(outDir), DYNAMIC_IMPORT);
    expect(lazyImports).toHaveLength(2);
    expect(new Set(lazyImports).size).toBe(2);
    lazyImports.forEach((lazyImport) => {
      expect(fs.existsSync(path.join(outDir, lazyImport))).toBe(true);
      expect(lazyImport).not.toMatch(/startup-/);
    });
  });

  it('should leave every relative import in the output pointing at a file that exists', () => {
    const { outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);

    merge(rootDir);

    listJsFiles(outDir).forEach((file) => {
      const code = fs.readFileSync(file, 'utf8');
      [...importsOf(code, STATIC_IMPORT), ...importsOf(code, DYNAMIC_IMPORT)].forEach((specifier) => {
        expect(fs.existsSync(path.resolve(path.dirname(file), specifier))).toBe(true);
      });
    });
  });

  it('should remove the original startup chunks and the temporary build folder', () => {
    const { outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);
    const originalStartupChunks = importsOf(readEntry(outDir), STATIC_IMPORT);

    merge(rootDir);

    expect(originalStartupChunks).toHaveLength(2);
    originalStartupChunks.forEach((chunk) => expect(fs.existsSync(path.join(outDir, chunk))).toBe(false));
    expect(fs.existsSync(path.join(outDir, '.merge-tmp'))).toBe(false);
  });

  it('should map the merged chunk back to the original source files', () => {
    const { srcDir, outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);

    merge(rootDir);

    const startupFile = importsOf(readEntry(outDir), STATIC_IMPORT)[0];
    const mapFile = path.join(outDir, `${startupFile}.map`);
    const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
    const sources = map.sources.map((source) => fs.realpathSync(path.resolve(path.dirname(mapFile), source)));
    expect(sources).toEqual(expect.arrayContaining([fs.realpathSync(path.join(srcDir, 'shared-a.js')), fs.realpathSync(path.join(srcDir, 'shared-b.js'))]));
    sources.forEach((source) => expect(source).not.toMatch(/[\\/]chunks[\\/]/));
  });

  it('should leave stylesheets in the chunks folder untouched', () => {
    const { outDir } = buildFixture(rootDir, SHARED_BY_LAZY_FEATURES);
    const stylesheet = path.join(outDir, 'chunks', 'theme-light.chunk.css');
    fs.writeFileSync(stylesheet, ':host { color: red; }');

    merge(rootDir);

    expect(fs.readFileSync(stylesheet, 'utf8')).toBe(':host { color: red; }');
  });

  it('should keep engine files that sit inside the build folder and are only mentioned as runtime paths', () => {
    const { outDir } = buildFixture(rootDir, {
      ...SHARED_BY_LAZY_FEATURES,
      'shared-a.js': 'export const a = () => "shared-a-" + Math.random() + "../core/pdf/Engine.js";',
    });
    const engine = path.join(outDir, 'core', 'pdf', 'Engine.js');
    fs.mkdirSync(path.dirname(engine), { recursive: true });
    fs.writeFileSync(engine, 'engine');

    merge(rootDir);

    expect(fs.readFileSync(engine, 'utf8')).toBe('engine');
  });

  it('should do nothing when the entry imports no chunks at startup', () => {
    const { outDir } = buildFixture(rootDir, {
      'lazy.js': 'export default () => "lazy";',
      'entry.js': 'window.open = () => import("./lazy.js");',
    });
    const before = readEntry(outDir);

    const { merged } = merge(rootDir);

    expect(merged).toBe(0);
    expect(readEntry(outDir)).toBe(before);
  });
});
