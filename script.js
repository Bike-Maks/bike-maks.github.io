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

// Polskie święta w danym roku. Ruchome liczymy od Wielkanocy.
function swieta(rok) {
  const a = rok % 19, b = Math.floor(rok / 100), c = rok % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  const wielkanoc = Date.UTC(rok, Math.floor(n / 31) - 1, (n % 31) + 1);
  const po = (dni) => new Date(wielkanoc + dni * 864e5).toISOString().slice(0, 10);
  return {
    [rok + "-01-01"]: "Nowy Rok", [rok + "-01-06"]: "Trzech Króli",
    [po(0)]: "Wielkanoc", [po(1)]: "Poniedziałek Wielkanocny",
    [rok + "-05-01"]: "1 maja", [rok + "-05-03"]: "3 maja",
    [po(49)]: "Zielone Świątki", [po(60)]: "Boże Ciało",
    [rok + "-08-15"]: "15 sierpnia", [rok + "-11-01"]: "Wszystkich Świętych", [rok + "-11-11"]: "11 listopada",
    [rok + "-12-24"]: "Wigilia", [rok + "-12-25"]: "Boże Narodzenie", [rok + "-12-26"]: "Drugi dzień świąt",
  };
}

async function pokazGodziny() {
  const odp = await fetch("godziny.json", { cache: "no-cache" });
  if (!odp.ok) return;
  const { dni, uwaga, uwaga_do, swieta_otwarte = ["Wigilia"], urlop_od, urlop_do } = await odp.json();
  const teraz = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }); // np. 2026-12-24

  // każdy dzień tygodnia to jego najbliższa data, więc po święcie godziny same wracają
  const wiersze = {};
  for (let i = 0; i < 7; i++) {
    const data = new Date(Date.parse(teraz) + i * 864e5);
    const iso = data.toISOString().slice(0, 10);
    const d = ["nd", "pn", "wt", "sr", "cz", "pt", "so"][data.getUTCDay()];
    const swieto = swieta(data.getUTCFullYear())[iso];
    const urlop = urlop_od && urlop_do && iso >= urlop_od && iso <= urlop_do;
    const zamkniete = urlop || (swieto && !swieta_otwarte.includes(swieto)) || dni[d] === "zamkniete";
    const dopisek = [i === 0 && "dziś", swieto, urlop && "urlop"].filter(Boolean).join(", ");
    const w = document.createElement("div");
    const dzien = document.createElement("dt");
    const ile = document.createElement("dd");
    dzien.textContent = DNI[d] + (dopisek ? " (" + dopisek + ")" : "");
    ile.textContent = zamkniete ? "Zamknięte" : Array.isArray(dni[d]) ? dni[d].join("–") : "Zadzwoń";
    w.classList.toggle("dzis", i === 0);
    w.append(dzien, ile);
    wiersze[d] = w;
  }
  document.getElementById("godziny-lista").replaceChildren(...Object.keys(DNI).map((d) => wiersze[d]));

  const ladnie = (iso) => iso.split("-").reverse().join(".");
  const u = document.getElementById("godziny-uwaga");
  u.textContent = [
    urlop_od && urlop_do && teraz <= urlop_do && "Urlop " + ladnie(urlop_od) + "–" + ladnie(urlop_do) + ", zamknięte.",
    uwaga && (!uwaga_do || teraz <= uwaga_do) && uwaga,
  ].filter(Boolean).join(" ");
  u.hidden = !u.textContent;
}
pokazGodziny().catch(() => {}); // bez godzin zostaje „Zadzwoń i zapytaj”
