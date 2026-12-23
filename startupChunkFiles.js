const fs = require('node:fs');
const path = require('node:path');
const remapping = require('@jridgewell/remapping');

const STATIC_IMPORT = /(?:^|[;}\s])(?:import|export)(?:[^'"`;()]*?from)?\s*["'](\.{1,2}\/[^"']+\.js)["']/g;

const messages = {
  restoreFailed: (cause, failures, backupDir) => `The merge failed (${cause}) and could not restore ${failures.join(', ')}. The originals are in ${backupDir}.`,
};

const readCode = (file) => fs.readFileSync(file, 'utf8').replace(/\/\/# sourceMappingURL=.*$/m, '');

/**
 * Returns the absolute paths of every chunk the entry loads before it can run, found by following static imports only. The entry itself is not included.
 */
const getStartupChunks = (entryFile) => {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) {
      return;
    }
    seen.add(file);
    // The scan reads minified text, so a quoted path inside a string can match without being an import.
    if (!fs.existsSync(file)) {
      return;
    }
    for (const match of readCode(file).matchAll(STATIC_IMPORT)) {
      visit(path.resolve(path.dirname(file), match[1]));
    }
  };
  visit(entryFile);
  seen.delete(entryFile);
  return new Set([...seen].filter((file) => fs.existsSync(file)));
};

// A map is only usable when it can be traced to the original sources, so a merged file's map is composed with the esbuild maps of the files it was made from.
// The source paths are relative to the map's location, so they are rewritten for the folder the map is moved to.
const composeSourceMap = (rolldownMapFile, esbuildMaps, finalMapFile) => {
  const composed = remapping(fs.readFileSync(rolldownMapFile, 'utf8'), (source) => esbuildMaps.get(path.resolve(path.dirname(rolldownMapFile), source)) || null);
  composed.sources = composed.sources.map((source) => (source ? path.relative(path.dirname(finalMapFile), path.resolve(path.dirname(rolldownMapFile), source)) : source));
  return JSON.stringify(composed);
};

/**
 * Returns the files inside the build folder that the bundler consumed, together with their source maps, which are the files the merge replaces.
 * The list comes from the bundler's own output, so a file that is only mentioned as a string, such as a runtime path to an engine file, is never touched.
 */
const getReplacedFiles = (bundleOutput, buildPath) => [...new Set(bundleOutput
  .filter((item) => item.type === 'chunk')
  .flatMap((chunk) => chunk.moduleIds)
  .filter((id) => id.startsWith(`${buildPath}${path.sep}`)))]
  .flatMap((file) => [file, `${file}.map`])
  .filter((file) => fs.existsSync(file));

const listFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? listFiles(full) : [full];
});

/**
 * Composes the source map of every file in the temporary output with the esbuild map of the file it was made from, then rewrites it in place.
 * The esbuild maps are read when they are needed, and only for the files the bundler consumed.
 */
const composeSourceMaps = (buildPath, tempDir) => {
  const esbuildMaps = {
    get: (file) => (fs.existsSync(`${file}.map`) ? fs.readFileSync(`${file}.map`, 'utf8') : undefined),
  };
  for (const file of listFiles(tempDir).filter((f) => f.endsWith('.js.map'))) {
    fs.writeFileSync(file, composeSourceMap(file, esbuildMaps, path.join(buildPath, path.relative(tempDir, file))));
  }
};

/**
 * Moves the stale files aside, moves every file in tempDir into the build folder, and removes the temporary folders.
 * If any move fails, the files already placed are removed and the old ones are moved back, so a failure does not leave a half-deleted build.
 */
const replaceFiles = (buildPath, tempDir, staleFiles) => {
  const backupDir = path.join(buildPath, '.merge-backup');
  fs.rmSync(backupDir, { recursive: true, force: true });
  const movedAside = [];
  const placed = [];
  const moveFile = (from, to) => {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
  };
  try {
    for (const file of staleFiles) {
      const backup = path.join(backupDir, path.relative(buildPath, file));
      moveFile(file, backup);
      movedAside.push([file, backup]);
    }
    for (const file of listFiles(tempDir)) {
      const target = path.join(buildPath, path.relative(tempDir, file));
      moveFile(file, target);
      placed.push(target);
    }
  } catch (error) {
    placed.forEach((file) => fs.rmSync(file, { force: true }));
    const notRestored = [];
    movedAside.forEach(([file, backup]) => {
      try {
        moveFile(backup, file);
      } catch (restoreError) {
        notRestored.push(`${path.relative(buildPath, file)} (${restoreError.message})`);
      }
    });
    fs.rmSync(tempDir, { recursive: true, force: true });
    if (notRestored.length === 0) {
      fs.rmSync(backupDir, { recursive: true, force: true });
      throw error;
    }
    throw new Error(messages.restoreFailed(error.message, notRestored, backupDir), { cause: error });
  }
  fs.rmSync(backupDir, { recursive: true, force: true });
  fs.rmSync(tempDir, { recursive: true, force: true });
};

module.exports = { getStartupChunks, getReplacedFiles, composeSourceMaps, replaceFiles, messages };
