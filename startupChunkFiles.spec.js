const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getStartupChunks, getReplacedFiles, composeSourceMaps, replaceFiles, messages } = require('./startupChunkFiles');

const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};

describe('startupChunkFiles', () => {
  let buildPath;

  beforeEach(() => {
    buildPath = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'startup-chunk-files-')));
  });

  afterEach(() => {
    fs.rmSync(buildPath, { recursive: true, force: true });
  });

  describe('getStartupChunks', () => {
    it('should return the chunks the entry imports statically, including the ones they import, but not the entry or lazy chunks', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'import{a}from"./chunks/a.js";export{b}from"./chunks/b.js";window.open=()=>import("./chunks/lazy.js");');
      const a = write(path.join(buildPath, 'chunks', 'a.js'), 'import{c}from"./c.js";export const a=1;');
      const b = write(path.join(buildPath, 'chunks', 'b.js'), 'export const b=2;');
      const c = write(path.join(buildPath, 'chunks', 'c.js'), 'export const c=3;');
      write(path.join(buildPath, 'chunks', 'lazy.js'), 'export default 1;');

      expect([...getStartupChunks(entry)].sort()).toEqual([a, b, c].sort());
    });

    it('should return no chunks when the entry only imports lazily', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'window.open=()=>import("./chunks/lazy.js");');
      write(path.join(buildPath, 'chunks', 'lazy.js'), 'export default 1;');

      expect(getStartupChunks(entry).size).toBe(0);
    });

    it('should not loop forever when chunks import each other', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'import"./chunks/a.js";');
      const a = write(path.join(buildPath, 'chunks', 'a.js'), 'import"./b.js";');
      const b = write(path.join(buildPath, 'chunks', 'b.js'), 'import"./a.js";');

      expect([...getStartupChunks(entry)].sort()).toEqual([a, b].sort());
    });

    it('should ignore import paths that only appear in the source map comment', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'import"./chunks/a.js";\n//# sourceMappingURL=./chunks/not-a-chunk.js.map');
      const a = write(path.join(buildPath, 'chunks', 'a.js'), 'export const a=1;');

      expect([...getStartupChunks(entry)]).toEqual([a]);
    });
  });

  describe('getStartupChunks with paths that are not files', () => {
    it('should skip a quoted path that matches an import but does not exist, instead of failing the build', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'import"./chunks/a.js";');
      const a = write(path.join(buildPath, 'chunks', 'a.js'), 'const message="Cannot load import \\"./missing/file.js\\"";export{message}from"./missing/other.js";');

      expect([...getStartupChunks(entry)]).toEqual([a]);
    });
  });

  describe('getReplacedFiles', () => {
    const chunk = (...moduleIds) => ({ type: 'chunk', moduleIds });

    it('should return the files in the build folder that the bundler consumed, with their source maps', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'entry');
      const a = write(path.join(buildPath, 'chunks', 'a.js'), 'a');
      const aMap = write(path.join(buildPath, 'chunks', 'a.js.map'), '{}');

      expect(getReplacedFiles([chunk(entry, a)], buildPath).sort()).toEqual([a, aMap, entry].sort());
    });

    it('should not return files that are only mentioned as strings, such as engine files inside the build folder', () => {
      const entry = write(path.join(buildPath, 'chunks', 'entry.js'), 'window.engine="../core/pdf/PDFNet.js";');
      const engine = write(path.join(buildPath, 'core', 'pdf', 'PDFNet.js'), 'engine');
      const worker = write(path.join(buildPath, 'chunks', 'standalone-worker.js'), 'self.onmessage=()=>{};');

      const replaced = getReplacedFiles([chunk(entry)], buildPath);

      expect(replaced).toEqual([entry]);
      expect(replaced).not.toContain(engine);
      expect(replaced).not.toContain(worker);
    });

    it('should not return modules from outside the build folder, such as sources and dependencies', () => {
      const entry = write(path.join(buildPath, 'ui', 'entry.js'), 'entry');
      const outside = write(path.join(buildPath, 'node_modules', 'dep.js'), 'dep');

      expect(getReplacedFiles([chunk(entry, outside)], path.join(buildPath, 'ui'))).toEqual([entry]);
    });

    it('should skip modules that no longer exist and return each file once', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'entry');

      expect(getReplacedFiles([chunk(entry, entry, path.join(buildPath, 'missing.js'))], buildPath)).toEqual([entry]);
    });

    it('should ignore bundler output that is not a chunk', () => {
      const entry = write(path.join(buildPath, 'entry.js'), 'entry');

      expect(getReplacedFiles([{ type: 'asset', fileName: 'x.css' }, chunk(entry)], buildPath)).toEqual([entry]);
    });
  });

  describe('composeSourceMaps', () => {
    const map = (sources) => JSON.stringify({ version: 3, file: 'out.js', sources, names: [], mappings: 'AAAA' });

    it('should point a merged map at the original sources of the esbuild chunk it was made from', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      write(path.join(buildPath, 'chunks', 'A.js'), 'export const a=1;');
      write(path.join(buildPath, 'chunks', 'A.js.map'), map(['../src/a.js']));
      const rolldownMap = write(path.join(tempDir, 'chunks', 'startup.js.map'), map(['../../chunks/A.js']));

      composeSourceMaps(buildPath, tempDir);

      const { sources } = JSON.parse(fs.readFileSync(rolldownMap, 'utf8'));
      expect(sources.map((source) => path.resolve(buildPath, 'chunks', source))).toEqual([path.join(buildPath, 'src', 'a.js')]);
    });

    it('should keep pointing at the chunk when it has no esbuild map to trace through', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      write(path.join(buildPath, 'chunks', 'A.js'), 'export const a=1;');
      const rolldownMap = write(path.join(tempDir, 'chunks', 'startup.js.map'), map(['../../chunks/A.js']));

      composeSourceMaps(buildPath, tempDir);

      const { sources } = JSON.parse(fs.readFileSync(rolldownMap, 'utf8'));
      expect(sources.map((source) => path.resolve(buildPath, 'chunks', source))).toEqual([path.join(buildPath, 'chunks', 'A.js')]);
    });

    it('should not read source maps from the temporary folder as esbuild maps', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      write(path.join(tempDir, 'chunks', 'startup.js'), 'export const a=1;');
      write(path.join(tempDir, 'chunks', 'startup.js.map'), map(['../../chunks/A.js']));
      write(path.join(buildPath, 'chunks', 'A.js'), 'export const a=1;');
      write(path.join(buildPath, 'chunks', 'A.js.map'), map(['../src/a.js']));

      composeSourceMaps(buildPath, tempDir);

      const { sources } = JSON.parse(fs.readFileSync(path.join(tempDir, 'chunks', 'startup.js.map'), 'utf8'));
      expect(sources.map((source) => path.resolve(buildPath, 'chunks', source))).toEqual([path.join(buildPath, 'src', 'a.js')]);
    });
  });

  describe('replaceFiles', () => {
    it('should replace the stale files with the new ones and remove the temporary folders', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      const stale = write(path.join(buildPath, 'chunks', 'old.js'), 'old');
      const staleMap = write(path.join(buildPath, 'chunks', 'old.js.map'), 'old map');
      const untouched = write(path.join(buildPath, 'chunks', 'theme.chunk.css'), 'css');
      write(path.join(tempDir, 'chunks', 'startup.js'), 'new');

      replaceFiles(buildPath, tempDir, [stale, staleMap]);

      expect(fs.existsSync(stale)).toBe(false);
      expect(fs.existsSync(staleMap)).toBe(false);
      expect(fs.readFileSync(path.join(buildPath, 'chunks', 'startup.js'), 'utf8')).toBe('new');
      expect(fs.readFileSync(untouched, 'utf8')).toBe('css');
      expect(fs.existsSync(tempDir)).toBe(false);
      expect(fs.existsSync(path.join(buildPath, '.merge-backup'))).toBe(false);
    });

    it('should restore the original files and rethrow when a new file cannot be put in place', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      const stale = write(path.join(buildPath, 'chunks', 'old.js'), 'old');
      write(path.join(tempDir, 'chunks', 'startup.js'), 'new');
      // A non-empty folder where the new file must go makes the move fail after the stale file was already moved aside.
      write(path.join(buildPath, 'chunks', 'startup.js', 'blocker.txt'), 'blocker');

      expect(() => replaceFiles(buildPath, tempDir, [stale])).toThrow();

      expect(fs.readFileSync(stale, 'utf8')).toBe('old');
      expect(fs.readFileSync(path.join(buildPath, 'chunks', 'startup.js', 'blocker.txt'), 'utf8')).toBe('blocker');
      expect(fs.existsSync(path.join(buildPath, '.merge-backup'))).toBe(false);
      expect(fs.existsSync(tempDir)).toBe(false);
    });

    it('should clear a backup folder left behind by an earlier failed run', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      const stale = write(path.join(buildPath, 'chunks', 'old.js'), 'old');
      write(path.join(buildPath, '.merge-backup', 'leftover.js'), 'leftover');
      write(path.join(tempDir, 'chunks', 'startup.js'), 'new');

      replaceFiles(buildPath, tempDir, [stale]);

      expect(fs.existsSync(path.join(buildPath, '.merge-backup'))).toBe(false);
      expect(fs.readFileSync(path.join(buildPath, 'chunks', 'startup.js'), 'utf8')).toBe('new');
    });

    it('should keep the backup and report both errors when a stale file cannot be restored', () => {
      const tempDir = path.join(buildPath, '.merge-tmp');
      const stale = write(path.join(buildPath, 'chunks', 'old.js'), 'old');
      write(path.join(tempDir, 'chunks', 'startup.js'), 'new');
      const rename = fs.renameSync;
      let calls = 0;
      jest.spyOn(fs, 'renameSync').mockImplementation((from, to) => {
        calls += 1;
        if (calls > 1) {
          throw new Error(`move ${calls} failed`);
        }
        return rename(from, to);
      });

      let thrown;
      try {
        replaceFiles(buildPath, tempDir, [stale]);
      } catch (error) {
        thrown = error;
      }
      jest.restoreAllMocks();

      expect(thrown.message).toBe(messages.restoreFailed('move 2 failed', ['chunks/old.js (move 3 failed)'], path.join(buildPath, '.merge-backup')));
      expect(thrown.cause.message).toBe('move 2 failed');
      expect(fs.readFileSync(path.join(buildPath, '.merge-backup', 'chunks', 'old.js'), 'utf8')).toBe('old');
      expect(fs.existsSync(tempDir)).toBe(false);
    });
  });
});
