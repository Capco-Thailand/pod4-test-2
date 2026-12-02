import { lstat, mkdir, open, readFile, realpath, rename, rm, rmdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

/** @typedef {{ id: string, title: string }} Movie */
/** @typedef {{ id: string, movieId: string }} Rental */
/** @typedef {{ movies: Movie[], rentals: Rental[] }} Snapshot */
/** @typedef {{ status: 200 | 201, rentals: Rental[] } | { status: 400 | 409, message: string }} RentalDecision */

export class SaveError extends Error {}

/** @param {unknown} value @returns {value is NodeJS.ErrnoException} */
function isFileError(value) {
  return value instanceof Error && 'code' in value;
}

/** @param {string} file */
async function resolveStorePath(file) {
  const parent = dirname(file);
  await mkdir(parent, { recursive: true });
  const candidate = join(await realpath(parent), basename(file));
  try {
    await lstat(candidate);
  } catch (error) {
    if (isFileError(error) && error.code === 'ENOENT') return candidate;
    throw error;
  }
  return realpath(candidate);
}

/** @param {string} file @param {string} lock */
async function claimStore(file, lock) {
  try {
    await mkdir(lock);
  } catch (error) {
    if (isFileError(error) && error.code === 'EEXIST') {
      const entry = await lstat(lock).catch((lookupError) => {
        if (isFileError(lookupError) && lookupError.code === 'ENOENT') return undefined;
        throw lookupError;
      });
      if (!entry || entry.isDirectory()) {
        throw new Error(`Rental state file "${file}" is already owned. Stop the owning API instance before retrying.`, { cause: error });
      }
    }
    throw error;
  }
}

/** @param {string} file @returns {Promise<Rental[]>} */
async function loadRentals(file) {
  try {
    const data = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(data) || !data.every((rental) =>
      rental && typeof rental.id === 'string' && typeof rental.movieId === 'string'
    )) {
      throw new Error('The rental state file is invalid.');
    }
    return data;
  } catch (error) {
    if (isFileError(error) && error.code === 'ENOENT') return [];
    throw error;
  }
}

/** @param {string} file @param {string} temporary @param {Rental[]} rentals */
async function saveRentals(file, temporary, rentals) {
  let opened = false;
  try {
    const handle = await open(temporary, 'w');
    opened = true;
    try {
      await handle.writeFile(JSON.stringify(rentals, null, 2) + '\n');
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(temporary, file);
  } catch (cause) {
    if (opened) await rm(temporary, { force: true }).catch(() => {});
    throw new SaveError('Could not save rental state.', { cause });
  }
}

/** @param {string} stateFile */
export async function openStore(stateFile) {
  const file = await resolveStorePath(stateFile);
  const lock = file + '.lock';
  await claimStore(file, lock);
  const release = () => rmdir(lock);
  const temporary = join(lock, 'rentals.tmp');
  let pending = Promise.resolve();
  /** @type {Promise<void> | undefined} */
  let closing;
  /** @type {Rental[]} */
  let rentals;
  try {
    rentals = await loadRentals(file);
  } catch (error) {
    await release().catch((cleanupError) => {
      throw new AggregateError([error, cleanupError], `Failed to load and release rental state file "${file}".`);
    });
    throw error;
  }
  return {
    read: () => rentals,
    close() {
      closing ??= pending.then(release);
      return closing;
    },
    /**
     * @template {RentalDecision} Decision
     * @param {(current: Rental[]) => Decision} decide
     */
    update(decide) {
      if (closing) return Promise.reject(new Error('The rental store is closing.'));
      const operation = pending.then(async () => {
        const decision = decide(rentals);
        if ('rentals' in decision && decision.rentals !== rentals) {
          await saveRentals(file, temporary, decision.rentals);
          rentals = decision.rentals;
        }
        return decision;
      });
      pending = operation.then(() => {}, () => {});
      return operation;
    },
  };
}
