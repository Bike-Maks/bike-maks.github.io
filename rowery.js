// Pokazuje rowery zapisane w pliku rowery.json (dodajesz je w panel.html)
const lista = document.getElementById("lista");
const stan = document.getElementById("stan");
const galeria = document.getElementById("galeria");
const duze = document.getElementById("g-zdjecie");
let zdjecia = [], numer = 0, nazwaRoweru = "";

function el(znacznik, klasa, tekst) {
  const e = document.createElement(znacznik);
  if (klasa) e.className = klasa;
  if (tekst) e.textContent = tekst;
  return e;
}

function ileZdjec(n) {
  const koncowka = n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? "zdjęcia" : "zdjęć";
  return "Zobacz " + n + " " + koncowka;
}

function pokaz(n) {
  numer = (n + zdjecia.length) % zdjecia.length;
  duze.src = zdjecia[numer];
  duze.alt = nazwaRoweru + ", zdjęcie " + (numer + 1);
  document.getElementById("g-licznik").textContent = (numer + 1) + " z " + zdjecia.length;
}

function karta(r) {
  const k = el("article", "rowerek" + (r.sprzedany ? " rowerek--sprzedany" : ""));
  const foty = (r.zdjecia || []).filter((z) => /^img\/rowery\/[\w-]+\.jpg$/.test(z));
  if (foty.length) {
    const b = el("button", "rowerek__foto");
    b.type = "button";
    const img = el("img");
    img.src = foty[0];
    img.alt = r.nazwa;
    img.loading = "lazy";
    b.append(img);
    if (foty.length > 1) b.append(el("span", "rowerek__ile", ileZdjec(foty.length)));
    b.addEventListener("click", () => {
      zdjecia = foty;
      nazwaRoweru = r.nazwa;
      for (const id of ["g-wstecz", "g-dalej"]) document.getElementById(id).hidden = foty.length < 2;
      pokaz(0);
      galeria.showModal();
    });
    k.append(b);
  } else {
    k.append(el("p", "rowerek__foto rowerek__foto--brak", "Zdjęcia dodamy wkrótce"));
  }
  k.append(el("h2", "", r.nazwa));
  const cena = r.sprzedany ? "Sprzedany"
    : r.cena ? Number(r.cena).toLocaleString("pl-PL") + " zł" : "Zadzwoń po cenę";
  k.append(el("p", "rowerek__cena", cena));
  if (!r.sprzedany) k.append(el("p", "rowerek__stan", "Na stanie"));
  if (r.rozmiar) k.append(el("p", "rowerek__rozmiar", r.rozmiar));
  if (r.opis) k.append(el("p", "rowerek__opis", r.opis));
  return k;
}

document.getElementById("g-wstecz").addEventListener("click", () => pokaz(numer - 1));
document.getElementById("g-dalej").addEventListener("click", () => pokaz(numer + 1));
document.getElementById("g-zamknij").addEventListener("click", () => galeria.close());
galeria.addEventListener("click", (e) => { if (e.target === galeria) galeria.close(); });
galeria.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") pokaz(numer - 1);
  if (e.key === "ArrowRight") pokaz(numer + 1);
});

async function start() {
  try {
    const odp = await fetch("rowery.json", { cache: "no-cache" });
    if (!odp.ok && odp.status !== 404) throw new Error(odp.status);
    const rowery = odp.ok ? await odp.json() : [];
    // najpierw dostępne, sprzedane na koniec
    rowery.sort((a, b) => Number(!!a.sprzedany) - Number(!!b.sprzedany));
    lista.replaceChildren(...rowery.map(karta));
    stan.hidden = rowery.length > 0;
    stan.textContent = "Teraz nie mamy nic wystawionego. Zadzwoń, powiemy, co będzie: 500 061 486.";
  } catch {
    stan.textContent = "Nie udało się wczytać rowerów. Odśwież stronę albo zadzwoń: 500 061 486.";
  }
}
start();
