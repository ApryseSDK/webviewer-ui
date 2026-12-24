const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// The real bundler cannot load in Jest's jsdom environment and is covered end to end by mergeStartupChunks.spec.js. Here it is replaced by a bundler that writes one merged chunk, so what the merge hands to it and does with its output can be checked in-process.
const mockContent = {
  bundlerFailure: 'bundler failed',
  closeFailure: 'close failed',
};
const mockBundlerCalls = { input: null, output: null, closed: false, failWrite: false, failClose: false, moduleIds: [] };
jest.mock('rolldown', () => ({
  rolldown: async (input) => {
    mockBundlerCalls.input = input;
    return {
      close: async () => {
        mockBundlerCalls.closed = true;
        if (mockBundlerCalls.failClose) {
          throw new Error(mockContent.closeFailure);
        }
      },
      write: async (output) => {
        mockBundlerCalls.output = output;
        if (mockBundlerCalls.failWrite) {
          require('node:fs').mkdirSync(output.dir, { recursive: true });
          require('node:fs').writeFileSync(require('node:path').join(output.dir, 'partial.js'), 'partial');
          throw new Error(mockContent.bundlerFailure);
        }
        const fs = require('node:fs');
        const path = require('node:path');
        fs.mkdirSync(path.join(output.dir, 'chunks'), { recursive: true });
        fs.writeFileSync(path.join(output.dir, 'webviewer-ui.min.js'), 'import"./chunks/startup-1.js";');
        fs.writeFileSync(path.join(output.dir, 'chunks', 'startup-1.js'), 'export const merged=1;');
        // A real bundler writes the lazy chunks again, so they are replaced rather than lost.
        fs.writeFileSync(path.join(output.dir, 'chunks', 'lazy.js'), 'export default 1;');
        fs.writeFileSync(path.join(output.dir, 'chunks', 'startup-1.js.map'), JSON.stringify({ version: 3, file: 'startup-1.js', sources: ['../../chunks/a.js'], names: [], mappings: 'AAAA' }));
        return { output: [{ type: 'chunk', moduleIds: mockBundlerCalls.moduleIds }] };
      },
    };
  },
}));

const { mergeStartupChunks, messages } = require('./mergeStartupChunks');

const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};

describe('mergeStartupChunks orchestration', () => {
  let buildPath;

  beforeEach(() => {
    buildPath = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'merge-orchestration-')));
    mockBundlerCalls.input = null;
    mockBundlerCalls.output = null;
    mockBundlerCalls.closed = false;
    mockBundlerCalls.failWrite = false;
    mockBundlerCalls.failClose = false;
    mockBundlerCalls.moduleIds = [];
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fs.rmSync(buildPath, { recursive: true, force: true });
  });

  const buildWithStartupChunk = () => {
    mockBundlerCalls.moduleIds = [path.join(buildPath, 'webviewer-ui.min.js'), path.join(buildPath, 'chunks', 'a.js')];
    write(path.join(buildPath, 'webviewer-ui.min.js'), 'import"./chunks/a.js";window.open=()=>import("./chunks/lazy.js");');
    write(path.join(buildPath, 'chunks', 'a.js'), 'export const a=1;');
    write(path.join(buildPath, 'chunks', 'a.js.map'), JSON.stringify({ version: 3, file: 'a.js', sources: ['../src/a.js'], names: [], mappings: 'AAAA' }));
    write(path.join(buildPath, 'chunks', 'lazy.js'), 'export default 1;');
  };

  it('should replace the startup chunks with the merged chunk and keep lazy chunks', async () => {
    buildWithStartupChunk();

    const { merged } = await mergeStartupChunks(buildPath);

    expect(merged).toBe(1);
    expect(fs.existsSync(path.join(buildPath, 'chunks', 'a.js'))).toBe(false);
    expect(fs.readFileSync(path.join(buildPath, 'chunks', 'startup-1.js'), 'utf8')).toBe('export const merged=1;');
    expect(fs.readFileSync(path.join(buildPath, 'chunks', 'lazy.js'), 'utf8')).toBe('export default 1;');
  });

  it('should group exactly the chunks the entry imports at startup into one chunk', async () => {
    buildWithStartupChunk();

    await mergeStartupChunks(buildPath);

    const [group] = mockBundlerCalls.output.codeSplitting.groups;
    expect(group.name).toBe('startup');
    expect(group.test(path.join(buildPath, 'chunks', 'a.js'))).toBe(true);
    expect(group.test(path.join(buildPath, 'chunks', 'lazy.js'))).toBe(false);
    expect(group.test(path.join(buildPath, 'webviewer-ui.min.js'))).toBe(false);
  });

  it('should keep the order of the already minified code and not tree shake it again', async () => {
    buildWithStartupChunk();

    await mergeStartupChunks(buildPath);

    expect(mockBundlerCalls.input.treeshake).toBe(false);
    expect(mockBundlerCalls.input.input).toEqual({ 'webviewer-ui.min': path.join(buildPath, 'webviewer-ui.min.js') });
  });

  it('should point the merged source map at the original sources', async () => {
    buildWithStartupChunk();

    await mergeStartupChunks(buildPath);

    const mapFile = path.join(buildPath, 'chunks', 'startup-1.js.map');
    const { sources } = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
    expect(sources.map((source) => path.resolve(path.dirname(mapFile), source))).toEqual([path.join(buildPath, 'src', 'a.js')]);
  });

  it('should leave engine files that are only mentioned in a chunk alone', async () => {
    buildWithStartupChunk();
    const engine = path.join(buildPath, 'core', 'pdf', 'PDFNet.js');
    fs.mkdirSync(path.dirname(engine), { recursive: true });
    fs.writeFileSync(engine, 'engine');
    fs.writeFileSync(path.join(buildPath, 'chunks', 'a.js'), 'window.engine="../core/pdf/PDFNet.js";');

    await mergeStartupChunks(buildPath);

    expect(fs.readFileSync(engine, 'utf8')).toBe('engine');
    expect(fs.existsSync(path.join(buildPath, 'chunks', 'a.js'))).toBe(false);
  });

  it('should close the bundler and remove the temporary folder when the bundler fails', async () => {
    buildWithStartupChunk();
    mockBundlerCalls.failWrite = true;

    await expect(mergeStartupChunks(buildPath)).rejects.toThrow(mockContent.bundlerFailure);

    expect(mockBundlerCalls.closed).toBe(true);
    expect(fs.existsSync(path.join(buildPath, '.merge-tmp'))).toBe(false);
    expect(fs.existsSync(path.join(buildPath, 'chunks', 'a.js'))).toBe(true);
  });

  it('should close the bundler after a successful merge', async () => {
    buildWithStartupChunk();

    await mergeStartupChunks(buildPath);

    expect(mockBundlerCalls.closed).toBe(true);
  });

  it('should leave the build alone and not call the bundler when the entry has no startup chunks', async () => {
    write(path.join(buildPath, 'webviewer-ui.min.js'), 'window.open=()=>import("./chunks/lazy.js");');
    write(path.join(buildPath, 'chunks', 'lazy.js'), 'export default 1;');

    const { merged } = await mergeStartupChunks(buildPath);

    expect(merged).toBe(0);
    expect(mockBundlerCalls.input).toBeNull();
    expect(fs.existsSync(path.join(buildPath, 'chunks', 'lazy.js'))).toBe(true);
  });

  it('should clear a temporary folder left behind by an earlier failed run', async () => {
    buildWithStartupChunk();
    write(path.join(buildPath, '.merge-tmp', 'leftover.js'), 'leftover');

    await mergeStartupChunks(buildPath);

    expect(fs.existsSync(path.join(buildPath, 'leftover.js'))).toBe(false);
    expect(fs.existsSync(path.join(buildPath, '.merge-tmp'))).toBe(false);
  });

  it('should warn when the entry has no static imports so a silent regression is visible in the build log', async () => {
    write(path.join(buildPath, 'webviewer-ui.min.js'), 'window.open=()=>import("./chunks/lazy.js");');

    await mergeStartupChunks(buildPath);

    expect(console.warn).toHaveBeenCalledWith(messages.noStaticImports(path.join(buildPath, 'webviewer-ui.min.js')));
  });

  it('should fail and leave the build unchanged when the bundler does not put every startup chunk in the merged chunk', async () => {
    buildWithStartupChunk();
    mockBundlerCalls.moduleIds = [];

    await expect(mergeStartupChunks(buildPath)).rejects.toThrow(messages.incompleteMerge(0, 1));

    expect(fs.existsSync(path.join(buildPath, 'chunks', 'a.js'))).toBe(true);
    expect(fs.existsSync(path.join(buildPath, 'chunks', 'startup-1.js'))).toBe(false);
    expect(fs.existsSync(path.join(buildPath, '.merge-tmp'))).toBe(false);
  });

  it('should report the error from the bundler when closing it fails as well', async () => {
    buildWithStartupChunk();
    mockBundlerCalls.failWrite = true;
    mockBundlerCalls.failClose = true;

    await expect(mergeStartupChunks(buildPath)).rejects.toThrow(mockContent.bundlerFailure);
  });

  it('should not fail a successful merge because the bundler could not be closed', async () => {
    buildWithStartupChunk();
    mockBundlerCalls.failClose = true;

    await expect(mergeStartupChunks(buildPath)).resolves.toEqual({ merged: 1 });
    expect(console.warn).toHaveBeenCalledWith(messages.closeFailed(mockContent.closeFailure));
  });
});
