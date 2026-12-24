// Adres na mapie: jak się zmieni, popraw tu oraz w index.html
const ADRES = "Budzyń 72, 32-060 Liszki";

/* ---------- Zakładki z naprawami ---------- */
const zakladki = [...document.querySelectorAll(".zakladki [role=tab]")];

function wybierz(nazwa) {
  for (const z of zakladki) {
    const tak = z.dataset.czesc === nazwa;
    z.setAttribute("aria-selected", tak);
    z.tabIndex = tak ? 0 : -1;
    document.getElementById(z.getAttribute("aria-controls")).hidden = !tak;
  }
}

for (const z of zakladki) z.addEventListener("click", () => wybierz(z.dataset.czesc));

// Strzałki na klawiaturze przełączają zakładki
document.querySelector(".zakladki").addEventListener("keydown", (e) => {
  const i = zakladki.indexOf(document.activeElement);
  const n = zakladki.length;
  const cel = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
  if (cel === undefined || i < 0) return;
  e.preventDefault();
  zakladki[cel].focus();
  wybierz(zakladki[cel].dataset.czesc);
});

wybierz("naped");

/* ---------- Mapa: Google ładuje się dopiero po kliknięciu ---------- */
document.getElementById("pokaz-mape").addEventListener("click", () => {
  const ramka = document.createElement("iframe");
  ramka.title = "Mapa dojazdu do Bike-Maks";
  ramka.src = `https://www.google.com/maps?q=${encodeURIComponent(ADRES)}&hl=pl&z=14&output=embed`;
  document.getElementById("mapa").replaceChildren(ramka);
});
