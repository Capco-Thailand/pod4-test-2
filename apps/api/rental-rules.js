import { randomUUID } from 'node:crypto';

/** @typedef {import('./store.js').Rental} Rental */
/** @typedef {import('./store.js').RentalDecision} RentalDecision */

/** @param {Rental[]} rentals @param {string} movieId @returns {RentalDecision} */
export function rentMovie(rentals, movieId) {
  if (rentals.some((rental) => rental.movieId === movieId)) {
    return { status: 409, message: 'This movie is already rented.' };
  }
  return { status: 201, rentals: [...rentals, { id: randomUUID(), movieId }] };
}

/** @param {Rental[]} rentals @param {string} rentalId @returns {{ status: 200, rentals: Rental[] }} */
export function returnMovie(rentals, rentalId) {
  const remaining = rentals.filter((rental) => rental.id !== rentalId);
  return { status: 200, rentals: remaining.length === rentals.length ? rentals : remaining };
}
