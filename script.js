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

/* ---------- Godziny otwarcia: zmieniasz je w panel.html ---------- */
const DNI = { pn: "Poniedziałek", wt: "Wtorek", sr: "Środa", cz: "Czwartek", pt: "Piątek", so: "Sobota", nd: "Niedziela" };

async function pokazGodziny() {
  const odp = await fetch("godziny.json", { cache: "no-cache" });
  if (!odp.ok) return;
  const { dni, uwaga, uwaga_do } = await odp.json();
  const teraz = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }); // np. 2026-12-24
  const dzis = ["nd", "pn", "wt", "sr", "cz", "pt", "so"][new Date(teraz).getUTCDay()];
  document.getElementById("godziny-lista").replaceChildren(...Object.keys(DNI).map((d) => {
    const w = document.createElement("div");
    const dzien = document.createElement("dt");
    const ile = document.createElement("dd");
    dzien.textContent = DNI[d] + (d === dzis ? " (dziś)" : "");
    ile.textContent = Array.isArray(dni[d]) ? dni[d].join("–") : dni[d] === "zamkniete" ? "Zamknięte" : "Zadzwoń";
    w.classList.toggle("dzis", d === dzis);
    w.append(dzien, ile);
    return w;
  }));
  const u = document.getElementById("godziny-uwaga");
  u.textContent = uwaga;
  u.hidden = !uwaga || (uwaga_do && teraz > uwaga_do);
}
pokazGodziny().catch(() => {}); // bez godzin zostaje „Zadzwoń i zapytaj”
