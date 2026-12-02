import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../design/global.css';

/** @typedef {import('../../api/store.js').Snapshot} Snapshot */
/** @typedef {import('../../api/store.js').Movie} Movie */
/** @typedef {import('../../api/store.js').Rental} Rental */
/** @typedef {{ movie: Movie, rentalId?: string, conflict: boolean }} FailedAction */

class RequestError extends Error {
  /** @param {number} status */
  constructor(status) {
    super('Could not complete the request.');
    this.status = status;
  }
}

/** @param {string} path @param {RequestInit} [options] @returns {Promise<Snapshot>} */
async function requestSnapshot(path, options) {
  const response = await fetch('/api' + path, options);
  if (!response.ok) throw new RequestError(response.status);
  return response.json();
}

function App() {
  const [rentalsView, setRentalsView] = useState(() => window.location.hash === '#rentals');
  const [snapshot, setSnapshot] = useState(/** @type {Snapshot | null} */ (null));
  const [readStatus, setReadStatus] = useState('loading');
  const [pendingMovie, setPendingMovie] = useState('');
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState(/** @type {FailedAction | null} */ (null));
  const inFlight = useRef(false);
  const heading = useRef(/** @type {HTMLHeadingElement | null} */ (null));
  const removedControl = useRef(/** @type {HTMLButtonElement | null} */ (null));
  const focusView = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    /** @param {HashChangeEvent} event */
    function changeView(event) {
      const next = new URL(event.newURL).hash === '#rentals';
      if (next === rentalsView) return;
      focusView.current = true;
      setNotice('');
      setRentalsView(next);
    }
    window.addEventListener('hashchange', changeView);
    return () => window.removeEventListener('hashchange', changeView);
  }, [rentalsView]);

  useLayoutEffect(() => {
    if (focusView.current) heading.current?.focus();
    focusView.current = false;
  }, [rentalsView]);

  useLayoutEffect(() => {
    if (removedControl.current && !removedControl.current.isConnected) {
      heading.current?.focus();
    }
    removedControl.current = null;
  }, [snapshot, readStatus]);

  /** @param {AbortSignal} [signal] @param {HTMLButtonElement} [control] */
  async function refresh(signal, control) {
    setReadStatus('loading');
    try {
      const confirmed = await requestSnapshot('/state', { signal });
      if (signal?.aborted) return;
      if (control && document.activeElement === control) removedControl.current = control;
      setSnapshot(confirmed);
      setReadStatus('ready');
    } catch {
      if (!signal?.aborted) setReadStatus('failed');
    }
  }

  /** @param {Movie} movie @param {Rental | undefined} rental @param {HTMLButtonElement} control */
  async function save(movie, rental, control) {
    if (inFlight.current || readStatus !== 'ready') return;
    inFlight.current = true;
    setPendingMovie(movie.id);
    setNotice('');
    setSaveError(null);
    try {
      const confirmed = rental
        ? await requestSnapshot(`/rentals/${encodeURIComponent(rental.id)}`, { method: 'DELETE' })
        : await requestSnapshot('/rentals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ movieId: movie.id }),
          });
      if (document.activeElement === control) removedControl.current = control;
      setSnapshot(confirmed);
      const newerRental = rental && confirmed.rentals.some((current) =>
        current.movieId === movie.id && current.id !== rental.id
      );
      setNotice(newerRental
        ? `${movie.title} has a newer active rental.`
        : `${movie.title} ${rental ? 'returned' : 'rented'}.`);
    } catch (error) {
      setSaveError({
        movie,
        rentalId: rental?.id,
        conflict: !rental && error instanceof RequestError && error.status === 409,
      });
      setPendingMovie('');
      await refresh(undefined, control);
    } finally {
      setPendingMovie('');
      inFlight.current = false;
    }
  }

  const rentals = new Map(snapshot?.rentals.map((rental) => [rental.movieId, rental]));
  const movies = snapshot?.movies.filter((movie) => !rentalsView || rentals.has(movie.id));
  const action = rentalsView ? 'Return' : 'Rent';
  const listName = rentalsView ? 'active rentals' : 'the catalog';
  const canRetry = saveError && readStatus === 'ready'
    && rentalsView === Boolean(saveError.rentalId)
    && snapshot?.movies.some((movie) => movie.id === saveError.movie.id)
    && rentals.get(saveError.movie.id)?.id === saveError.rentalId;
  const error = [
    saveError && (saveError.conflict ? `${saveError.movie.title} was already rented.` : 'Could not save the change.'),
    canRetry && 'Please try again.',
    readStatus === 'failed' && `Could not load ${listName}.`,
  ].filter(Boolean).join(' ');

  return (
    <>
      <header className="top">
        <div className="shell wordmark">
          <span className="film-mark" aria-hidden="true" />
          Movie Rental
        </div>
      </header>
      <main className="shell">
        <nav className="view-switch" aria-label="Rental views">
          <a href="#catalog" aria-current={rentalsView ? undefined : 'page'}>Catalog</a>
          <a href="#rentals" aria-current={rentalsView ? 'page' : undefined}>Active rentals</a>
        </nav>
        <h1 ref={heading} tabIndex={-1}>{rentalsView ? 'Active rentals' : 'Movie catalog'}</h1>
        <p id="feedback" role="status" aria-atomic="true">{notice}</p>
        <p id="error" role="alert">{error}</p>
        {readStatus === 'loading' && (
          <div className="state"><p>{rentalsView ? 'Loading active rentals…' : 'Loading movies…'}</p></div>
        )}
        {readStatus === 'failed' && (
          <div className="state">
            <button type="button" onClick={() => {
              heading.current?.focus();
              void refresh();
            }}>Retry</button>
          </div>
        )}
        {movies?.length === 0 && (
          <div className="state">
            <p>{rentalsView ? 'You have no active rentals.' : 'No movies in the catalog.'}</p>
            {rentalsView && <a href="#catalog">Browse catalog</a>}
          </div>
        )}
        {Boolean(movies?.length) && (
          <ul className="movie-list">
            {movies?.map((movie) => {
              const rental = rentals.get(movie.id);
              const buttonText = pendingMovie === movie.id ? `${action}ing…` : action;
              return (
                <li className="movie" key={movie.id}>
                  <h2>{movie.title}</h2>
                  {!rentalsView && <span className="chip" data-rented={Boolean(rental)}>{rental ? 'Rented' : 'Available'}</span>}
                  {(rentalsView || !rental) && (
                    <button
                      type="button"
                      data-action={action.toLowerCase()}
                      aria-label={`${buttonText} ${movie.title}`}
                      aria-disabled={Boolean(pendingMovie) || readStatus !== 'ready' || undefined}
                      onClick={(event) => void save(movie, rental, event.currentTarget)}
                    >
                      {buttonText}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<App />);
