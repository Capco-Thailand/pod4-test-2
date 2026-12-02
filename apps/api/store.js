import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname } from 'node:path';

/** @typedef {{ id: string, title: string }} Movie */
/** @typedef {{ id: string, movieId: string }} Rental */
/** @typedef {{ movies: Movie[], rentals: Rental[] }} Snapshot */
/** @typedef {{ status: 200 | 201, rentals: Rental[] } | { status: 400 | 409, message: string }} RentalDecision */

export class SaveError extends Error {}

/** @param {unknown} value @returns {value is NodeJS.ErrnoException} */
function isFileError(value) {
  return value instanceof Error && 'code' in value;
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

/** @param {string} file @param {Rental[]} rentals */
async function saveRentals(file, rentals) {
  const temporary = file + '.tmp';
  let opened = false;
  try {
    await mkdir(dirname(file), { recursive: true });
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

/** @param {string} file */
export async function openStore(file) {
  let rentals = await loadRentals(file);
  let pending = Promise.resolve();
  return {
    read: () => rentals,
    /**
     * @template {RentalDecision} Decision
     * @param {(current: Rental[]) => Decision} decide
     */
    update(decide) {
      const operation = pending.then(async () => {
        const decision = decide(rentals);
        if ('rentals' in decision && decision.rentals !== rentals) {
          await saveRentals(file, decision.rentals);
          rentals = decision.rentals;
        }
        return decision;
      });
      pending = operation.then(() => {}, () => {});
      return operation;
    },
  };
}
