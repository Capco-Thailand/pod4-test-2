const movies = [
  { id: "harbor", title: "Harbor Lights" },
  { id: "northbound", title: "Northbound" },
  { id: "weekend", title: "The Long Weekend" },
];

const preview = new URLSearchParams(location.search).get("preview");
const title = document.querySelector("#view-title");
const content = document.querySelector("#movies");
const feedback = document.querySelector("#feedback");
const error = document.querySelector("#error");
const template = document.querySelector("#movie-row");
const links = document.querySelectorAll(".view-switch a");
const storageKey = "movie-rental-preview";
let rentals = new Set(JSON.parse(sessionStorage.getItem(storageKey) ?? '["northbound"]'));
let readError = preview === "load-error";
let saveError = preview === "save-error";
let pending = false;

function showState(message, href) {
  const panel = document.createElement("div");
  panel.className = "state";
  const text = document.createElement("p");
  text.textContent = message;
  panel.append(text);
  if (href) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = "Browse catalog";
    panel.append(link);
  }
  content.replaceChildren(panel);
  return panel;
}

function render() {
  const rentalsView = location.hash === "#rentals";
  title.textContent = rentalsView ? "Active rentals" : "Movie catalog";
  for (const link of links) {
    if (link.hash === (rentalsView ? "#rentals" : "#catalog")) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }

  if (preview === "loading") {
    showState(rentalsView ? "Loading active rentals…" : "Loading movies…");
    return;
  }

  if (readError) {
    const panel = showState(rentalsView ? "Could not load active rentals." : "Could not load the catalog.");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => {
      readError = false;
      render();
      title.focus();
    });
    panel.append(retry);
    return;
  }

  const visible = preview === "empty"
    ? []
    : movies.filter((movie) => !rentalsView || rentals.has(movie.id));

  if (visible.length === 0) {
    showState(rentalsView ? "You have no active rentals." : "No movies in the catalog.", rentalsView ? "#catalog" : undefined);
    return;
  }

  const list = document.createElement("ul");
  list.className = "movie-list";
  for (const movie of visible) {
    const row = template.content.cloneNode(true);
    const chip = row.querySelector(".chip");
    const button = row.querySelector("button");
    const rented = rentals.has(movie.id);
    row.querySelector("h2").textContent = movie.title;
    chip.textContent = rented ? "Rented" : "Available";
    chip.dataset.rented = String(rented);
    chip.hidden = rentalsView;
    button.hidden = rented && !rentalsView;
    const action = rentalsView ? "Return" : "Rent";
    button.dataset.action = action.toLowerCase();
    button.textContent = action;
    button.setAttribute("aria-label", action + " " + movie.title);
    button.addEventListener("click", () => save(movie, rentalsView, button));
    list.append(row);
  }
  content.replaceChildren(list);
}

async function save(movie, returning, button) {
  if (pending) return;
  pending = true;
  button.setAttribute("aria-disabled", "true");
  button.textContent = returning ? "Returning…" : "Renting…";
  feedback.textContent = "";
  error.textContent = "";
  await new Promise((resolve) => setTimeout(resolve, 180));
  if (saveError) {
    saveError = false;
    pending = false;
    error.textContent = "Could not save the change. Please try again.";
    if (button.isConnected) {
      button.removeAttribute("aria-disabled");
      button.textContent = returning ? "Return" : "Rent";
    }
    return;
  }

  if (returning) {
    rentals.delete(movie.id);
  } else {
    rentals.add(movie.id);
  }
  sessionStorage.setItem(storageKey, JSON.stringify([...rentals]));
  pending = false;
  const restoreFocus = document.activeElement === button;
  render();
  feedback.textContent = movie.title + (returning ? " returned." : " rented.");
  if (restoreFocus) title.focus();
}

window.addEventListener("hashchange", () => {
  feedback.textContent = "";
  error.textContent = "";
  render();
  title.focus();
});
render();
