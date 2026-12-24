const fs = require('node:fs');
const path = require('node:path');
const { rolldown } = require('rolldown');
const { getStartupChunks, getReplacedFiles, composeSourceMaps, replaceFiles } = require('./startupChunkFiles');

const messages = {
  noStaticImports: (entryFile) => `No static imports were found in ${entryFile}, so the startup chunks were not merged.`,
  incompleteMerge: (merged, expected) => `Only ${merged} of ${expected} startup chunks ended up in the merged chunk, so the build was left unchanged.`,
  closeFailed: (reason) => `Could not close the bundler: ${reason}`,
};

const countMergedChunks = (bundleOutput, startupChunks) => {
  const merged = new Set(bundleOutput
    .filter((item) => item.type === 'chunk' && !item.isEntry)
    .flatMap((chunk) => chunk.moduleIds)
    .filter((id) => startupChunks.has(id)));
  return merged.size;
};

/**
 * Rewrites the esbuild output so that all chunks the entry imports statically become one chunk, and lazy chunks stay separate.
 * esbuild creates one chunk per set of dynamic import points, so the entry ends up with over a hundred static imports that the browser must fetch before anything runs.
 * The source maps of the replaced files are composed into the new ones, so they still point to the original sources.
 */
const mergeStartupChunks = async (buildPath) => {
  const realBuildPath = fs.realpathSync(buildPath);
  const entryFile = path.join(realBuildPath, 'webviewer-ui.min.js');
  const startupChunks = getStartupChunks(entryFile);
  if (startupChunks.size === 0) {
    console.warn(messages.noStaticImports(entryFile));
    return { merged: 0 };
  }

  const tempDir = path.join(realBuildPath, '.merge-tmp');
  fs.rmSync(tempDir, { recursive: true, force: true });

  const bundle = await rolldown({
    input: { 'webviewer-ui.min': entryFile },
    // The input is already tree shaken and minified by esbuild, and the module order must not change.
    treeshake: false,
    logLevel: 'warn',
  });
  let replacedFiles;
  let merged;
  try {
    const { output } = await bundle.write({
      dir: tempDir,
      format: 'esm',
      entryFileNames: '[name].js',
      chunkFileNames: 'chunks/[name]-[hash].js',
      minify: true,
      sourcemap: true,
      codeSplitting: {
        groups: [{ name: 'startup', test: (id) => startupChunks.has(id), priority: 20, minSize: 0 }],
      },
    });
    merged = countMergedChunks(output, startupChunks);
    if (merged !== startupChunks.size) {
      throw new Error(messages.incompleteMerge(merged, startupChunks.size));
    }
    composeSourceMaps(realBuildPath, tempDir);
    // Only the files the bundler consumed are replaced. Anything else in the build folder, including CSS and engine files, stays where it is.
    replacedFiles = getReplacedFiles(output, realBuildPath);
  } catch (error) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw error;
  } finally {
    await bundle.close().catch((error) => console.warn(messages.closeFailed(error.message)));
  }
  replaceFiles(realBuildPath, tempDir, replacedFiles);

  return { merged };
};

module.exports = { mergeStartupChunks, messages };
