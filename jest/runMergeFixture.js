// Runs outside of Jest because esbuild and rolldown cannot load inside Jest's jsdom environment.
// Usage: node runMergeFixture.js build|merge <rootDir>
const path = require('node:path');
const esbuild = require('esbuild');
const { mergeStartupChunks } = require('../mergeStartupChunks');

const [mode, rootDir] = process.argv.slice(2);
const outDir = path.join(rootDir, 'build');

const run = async () => {
  if (mode === 'build') {
    await esbuild.build({
      entryPoints: [path.join(rootDir, 'src', 'entry.js')],
      outdir: outDir,
      entryNames: 'webviewer-ui.min',
      chunkNames: 'chunks/[hash]',
      bundle: true,
      splitting: true,
      format: 'esm',
      minify: true,
      sourcemap: true,
    });
    return {};
  }
  return mergeStartupChunks(outDir);
};

run().then((result) => {
  process.stdout.write(JSON.stringify(result));
}, (error) => {
  process.stderr.write(String(error?.stack ?? error));
  process.exit(1);
});
