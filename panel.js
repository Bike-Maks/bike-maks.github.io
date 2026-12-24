// Panel właściciela. Zapisuje godziny otwarcia prosto na GitHuba.
// Klucza nie ma w kodzie: wpisuje go właściciel, a uprawnienia sprawdza GitHub.
const REPO = "https://api.github.com/repos/Bike-Maks/bike-maks.github.io/";
const PLIK = "contents/godziny.json";
const DNI = { pn: "Poniedziałek", wt: "Wtorek", sr: "Środa", cz: "Czwartek", pt: "Piątek", so: "Sobota", nd: "Niedziela" };
const SWIETA = ["Nowy Rok", "Trzech Króli", "Wielkanoc", "Poniedziałek Wielkanocny", "1 maja", "3 maja", "Zielone Świątki", "Boże Ciało",
  "15 sierpnia", "Wszystkich Świętych", "11 listopada", "Wigilia", "Boże Narodzenie", "Drugi dzień świąt"]; // nazwy jak w script.js
const $ = (id) => document.getElementById(id);
let klucz = "";
let wersja = ""; // wersja pliku, żeby nie nadpisać czyjejś zmiany

async function api(sciezka, metoda, dane) {
  let odp;
  try {
    odp = await fetch(REPO + sciezka, {
      method: metoda || "GET",
      cache: "no-store",
      headers: { Authorization: "Bearer " + klucz, Accept: "application/vnd.github+json" },
      body: dane && JSON.stringify(dane),
    });
  } catch {
    throw new Error("Brak połączenia z GitHubem. Sprawdź internet i spróbuj jeszcze raz.");
  }
  if (odp.ok) return odp.json();
  const s = odp.status;
  const blad = new Error(
    s === 401 ? "Klucz jest zły albo wygasł. Zrób nowy i wklej go tutaj."
    : s === 403 || s === 404 ? "Ten klucz nie może zapisywać na stronie. Sprawdź, czy wybrałeś bike-maks.github.io i Contents: Read and write."
    : s === 409 || s === 422 ? "Godziny zmieniły się w innym oknie. Odśwież stronę i wpisz jeszcze raz."
    : "GitHub zwrócił błąd " + s + ". Spróbuj za chwilę.");
  blad.status = s;
  throw blad;
}

function powiedz(tekst, blad) {
  const k = $("komunikat");
  k.textContent = tekst;
  k.hidden = !tekst;
  k.classList.toggle("komunikat--blad", !!blad);
  if (tekst) k.scrollIntoView({ block: "nearest" });
}

async function pracuj(tekst, robota) {
  powiedz(tekst);
  document.body.inert = true;
  try {
    await robota();
  } catch (b) {
    powiedz(b.message, true);
    if (b.status === 401) wyloguj();
  } finally {
    document.body.inert = false;
  }
}

/* ---------- Formularz ---------- */
function pole(znacznik, id, opis) {
  const e = document.createElement(znacznik);
  e.id = id;
  e.setAttribute("aria-label", opis);
  return e;
}

function rysuj(g) {
  $("dni").replaceChildren(...Object.keys(DNI).map((d) => {
    const w = document.createElement("fieldset");
    w.className = "dzien";
    const nazwa = document.createElement("legend");
    nazwa.textContent = DNI[d];
    const stan = pole("select", d + "-stan", DNI[d]);
    for (const [v, t] of [["otwarte", "Otwarte"], ["zamkniete", "Zamknięte"], ["zadzwon", "Zadzwoń"]]) stan.append(new Option(t, v));
    const od = pole("input", d + "-od", DNI[d] + ", od");
    const doo = pole("input", d + "-do", DNI[d] + ", do");
    od.type = doo.type = "time";
    const otwarte = Array.isArray(g.dni[d]);
    stan.value = otwarte ? "otwarte" : g.dni[d];
    od.value = otwarte ? g.dni[d][0] : "12:00";
    doo.value = otwarte ? g.dni[d][1] : "19:00";
    const pokaz = () => { od.hidden = doo.hidden = stan.value !== "otwarte"; };
    stan.addEventListener("change", pokaz);
    pokaz();
    w.append(nazwa, stan, od, doo);
    return w;
  }));
  $("swieta").replaceChildren(...SWIETA.map((s) => {
    const l = document.createElement("label");
    const c = document.createElement("input");
    l.className = "ptaszek";
    c.type = "checkbox";
    c.value = s;
    c.checked = !(g.swieta_otwarte || ["Wigilia"]).includes(s);
    l.append(c, s);
    return l;
  }));
  $("urlop-od").value = g.urlop_od || "";
  $("urlop-do").value = g.urlop_do || "";
  $("uwaga").value = g.uwaga || "";
  $("uwaga-do").value = g.uwaga_do || "";
}

$("form-godziny").addEventListener("submit", (e) => {
  e.preventDefault();
  const dni = {};
  for (const d of Object.keys(DNI)) {
    const od = $(d + "-od").value, doo = $(d + "-do").value;
    if ($(d + "-stan").value !== "otwarte") dni[d] = $(d + "-stan").value;
    else if (od && doo && od < doo) dni[d] = [od, doo];
    else return powiedz(DNI[d] + ": popraw godziny. Otwarcie musi być przed zamknięciem.", true);
  }
  const urlop_od = $("urlop-od").value, urlop_do = $("urlop-do").value;
  if (!urlop_od !== !urlop_do || urlop_od > urlop_do) return powiedz("Urlop: wpisz pierwszy i ostatni dzień, w dobrej kolejności.", true);
  const swieta_otwarte = [...document.querySelectorAll("#swieta input:not(:checked)")].map((c) => c.value);
  const tekst = JSON.stringify({ dni, swieta_otwarte, urlop_od, urlop_do, uwaga: $("uwaga").value.trim(), uwaga_do: $("uwaga-do").value }, null, 2) + "\n";
  pracuj("Zapisuję.", async () => {
    const content = btoa(String.fromCharCode(...new TextEncoder().encode(tekst)));
    wersja = (await api(PLIK, "PUT", { message: "Zmiana godzin otwarcia", content, sha: wersja, branch: "main" })).content.sha;
    powiedz("Zapisane. Na stronie będzie widać za jakąś minutę.");
  });
});

/* ---------- Wejście i wyjście ---------- */
function pokazPanel(tak) {
  $("panel").hidden = $("wyloguj").hidden = !tak;
  $("logowanie").hidden = tak;
  $("klucz").value = "";
}

function wyloguj() {
  klucz = "";
  localStorage.removeItem("bm-klucz");
  pokazPanel(false);
}

async function wejdz(k, pamietaj) {
  klucz = k;
  try {
    await api("git/blobs", "POST", { content: "test", encoding: "utf-8" }); // czy klucz może zapisywać
    const plik = await api(PLIK + "?ref=main");
    wersja = plik.sha;
    rysuj(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(plik.content.replace(/\s/g, "")), (z) => z.charCodeAt(0)))));
  } catch (b) {
    pokazPanel(false);
    throw b;
  }
  if (pamietaj) localStorage.setItem("bm-klucz", k);
  pokazPanel(true);
  powiedz("");
}

$("form-klucz").addEventListener("submit", (e) => {
  e.preventDefault();
  const k = $("klucz").value.trim();
  pracuj("Sprawdzam klucz.", () => wejdz(k, $("pamietaj").checked));
});
$("wyloguj").addEventListener("click", () => { wyloguj(); powiedz(""); });

const zapamietany = localStorage.getItem("bm-klucz");
if (zapamietany) pracuj("Wczytuję.", () => wejdz(zapamietany, true));
else pokazPanel(false);
