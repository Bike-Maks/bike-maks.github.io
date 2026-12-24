// Panel właściciela. Zapisuje rowery prosto na GitHuba.
// Klucza nie ma w kodzie: wpisuje go właściciel, a uprawnienia sprawdza GitHub.
const REPO = "https://api.github.com/repos/Bike-Maks/bike-maks.github.io/";
const PLIK = "rowery.json";
const MAX_ZDJEC = 8;
const $ = (id) => document.getElementById(id);

let klucz = "";
let rowery = [];
let edytowany = null;   // id roweru, który zmieniamy
let foty = [];          // zdjęcia w formularzu: { sciezka, blob, url }
const podglady = {};    // świeżo wysłane zdjęcia, zanim strona się przebuduje

/* ---------- Rozmowa z GitHubem ---------- */
async function api(sciezka, metoda, dane, surowe) {
  let odp;
  try {
    odp = await fetch(REPO + sciezka, {
      method: metoda || "GET",
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + klucz,
        Accept: surowe ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      },
      body: dane ? JSON.stringify(dane) : undefined,
    });
  } catch {
    throw new Error("Brak połączenia z GitHubem. Sprawdź internet i spróbuj jeszcze raz.");
  }
  if (odp.ok) return surowe ? odp.text() : odp.json();
  const blad = new Error(
    odp.status === 401 ? "Klucz jest zły albo wygasł. Zrób nowy i wklej go tutaj."
    : odp.status === 403 || odp.status === 404 ? "Ten klucz nie może zapisywać na stronie. Sprawdź, czy wybrałeś bike-maks.github.io i Contents: Read and write."
    : "GitHub zwrócił błąd " + odp.status + ". Spróbuj za chwilę.");
  blad.status = odp.status;
  throw blad;
}

async function stanStrony() {
  const wersja = (await api("git/ref/heads/main")).object.sha;
  let dane = [];
  try {
    dane = JSON.parse(await api("contents/" + PLIK + "?ref=" + wersja, "GET", null, true));
  } catch (b) {
    if (b.status !== 404) throw b;
  }
  return { wersja, dane };
}

function naBase64(blob) {
  return new Promise((ok, zle) => {
    const c = new FileReader();
    c.onload = () => ok(c.result.split(",")[1]);
    c.onerror = zle;
    c.readAsDataURL(blob);
  });
}

// Jeden zapis = jedna zmiana na GitHubie: lista rowerów razem ze zdjęciami
async function zapisz(opis, zmien, nowe, usun) {
  const wpisy = [];
  for (const f of nowe || []) {
    const b = await api("git/blobs", "POST", { content: await naBase64(f.blob), encoding: "base64" });
    wpisy.push({ path: f.sciezka, mode: "100644", type: "blob", sha: b.sha });
  }
  for (const s of usun || []) wpisy.push({ path: s, mode: "100644", type: "blob", sha: null });
  for (let proba = 1; ; proba++) {
    const { wersja, dane } = await stanStrony();
    const lista = zmien(dane);
    const drzewo = (await api("git/commits/" + wersja)).tree.sha;
    const nowe_drzewo = await api("git/trees", "POST", {
      base_tree: drzewo,
      tree: [...wpisy, { path: PLIK, mode: "100644", type: "blob", content: JSON.stringify(lista, null, 2) + "\n" }],
    });
    const zmiana = await api("git/commits", "POST", { message: opis, tree: nowe_drzewo.sha, parents: [wersja] });
    try {
      await api("git/refs/heads/main", "PATCH", { sha: zmiana.sha });
    } catch (b) {
      // ktoś zapisał w tym samym czasie: bierzemy świeżą listę i próbujemy znowu
      if ((b.status === 422 || b.status === 409) && proba < 3) continue;
      throw b;
    }
    rowery = lista;
    return;
  }
}

/* ---------- Zdjęcia: zmniejszamy i usuwamy z nich dane o lokalizacji ---------- */
async function zmniejsz(plik) {
  const url = URL.createObjectURL(plik);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const skala = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const p = document.createElement("canvas");
    p.width = Math.round(img.naturalWidth * skala);
    p.height = Math.round(img.naturalHeight * skala);
    const c = p.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, p.width, p.height);
    c.drawImage(img, 0, 0, p.width, p.height);
    const blob = await new Promise((ok) => p.toBlob(ok, "image/jpeg", 0.82));
    if (!blob) throw new Error();
    return blob;
  } catch {
    throw new Error("Nie da się otworzyć zdjęcia " + plik.name + ". Zapisz je jako JPG i dodaj jeszcze raz.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- Wygląd ---------- */
function el(znacznik, klasa, tekst) {
  const e = document.createElement(znacznik);
  if (klasa) e.className = klasa;
  if (tekst) e.textContent = tekst;
  return e;
}

function guzik(tekst, akcja, klasa) {
  const b = el("button", klasa || "maly", tekst);
  b.type = "button";
  b.addEventListener("click", akcja);
  return b;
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
    if (b.status === 401) wyloguj(false);
  } finally {
    document.body.inert = false;
  }
}

function rysujMiniatury() {
  $("miniatury").replaceChildren(...foty.map((f, i) => {
    const m = el("figure");
    const img = el("img");
    img.src = f.url;
    img.alt = "Zdjęcie " + (i + 1);
    m.append(img);
    if (i > 0) m.append(guzik("Ustaw jako główne", () => { foty.splice(i, 1); foty.unshift(f); rysujMiniatury(); }));
    else m.append(el("span", "glowne", "Główne"));
    m.append(guzik("Usuń", () => { foty.splice(i, 1); rysujMiniatury(); }));
    return m;
  }));
}

function rysujListe() {
  $("pusto").hidden = rowery.length > 0;
  $("wystawione").replaceChildren(...rowery.map((r) => {
    const w = el("li");
    if (r.zdjecia[0]) {
      const img = el("img");
      img.src = podglady[r.zdjecia[0]] || r.zdjecia[0];
      img.alt = "";
      w.append(img);
    }
    const t = el("div");
    t.append(el("strong", "", r.nazwa));
    t.append(el("p", "", (r.cena ? r.cena.toLocaleString("pl-PL") + " zł" : "Zadzwoń po cenę") + (r.sprzedany ? ", sprzedany" : ", na stanie")));
    const g = el("div", "wystawione__guziki");
    g.append(guzik("Zmień", () => edytuj(r)));
    g.append(guzik(r.sprzedany ? "Znowu na stanie" : "Oznacz jako sprzedany", () => sprzedany(r)));
    const u = guzik("Usuń", () => {
      if (u.dataset.pewny) return skasuj(r);
      u.dataset.pewny = "1";
      u.textContent = "Na pewno usunąć?";
      setTimeout(() => { delete u.dataset.pewny; u.textContent = "Usuń"; }, 4000);
    });
    g.append(u);
    t.append(g);
    w.append(t);
    return w;
  }));
}

function wyczysc() {
  edytowany = null;
  foty = [];
  $("form-rower").reset();
  rysujMiniatury();
  $("form-tytul").textContent = "Dodaj rower";
  $("zapisz").textContent = "Dodaj rower";
  $("anuluj").hidden = true;
}

function edytuj(r) {
  edytowany = r.id;
  $("r-nazwa").value = r.nazwa;
  $("r-cena").value = r.cena || "";
  $("r-rozmiar").value = r.rozmiar;
  $("r-opis").value = r.opis;
  foty = r.zdjecia.map((s) => ({ sciezka: s, url: podglady[s] || s }));
  rysujMiniatury();
  $("form-tytul").textContent = "Zmień: " + r.nazwa;
  $("zapisz").textContent = "Zapisz zmiany";
  $("anuluj").hidden = false;
  powiedz("");
  scrollTo(0, 0);
  $("r-nazwa").focus();
}

/* ---------- Akcje ---------- */
const GOTOWE = " Na stronie będzie widać za jakąś minutę.";

function sprzedany(r) {
  const nowy = !r.sprzedany;
  return pracuj("Zapisuję.", async () => {
    await zapisz((nowy ? "Sprzedany: " : "Znowu na stanie: ") + r.nazwa,
      (l) => l.map((x) => (x.id === r.id ? { ...x, sprzedany: nowy } : x)));
    rysujListe();
    powiedz((nowy ? "Oznaczony jako sprzedany." : "Znowu na stanie.") + GOTOWE);
  });
}

function skasuj(r) {
  return pracuj("Usuwam.", async () => {
    await zapisz("Usuniety: " + r.nazwa, (l) => l.filter((x) => x.id !== r.id), [], r.zdjecia);
    if (edytowany === r.id) wyczysc();
    rysujListe();
    powiedz("Usunięte." + GOTOWE);
  });
}

$("form-rower").addEventListener("submit", (e) => {
  e.preventDefault();
  const nazwa = $("r-nazwa").value.trim();
  if (!nazwa) return powiedz("Wpisz nazwę roweru.", true);
  const stary = rowery.find((x) => x.id === edytowany);
  const id = stary ? stary.id : Date.now().toString(36);
  pracuj("Wysyłam. Nie zamykaj strony.", async () => {
    const nowe = foty.filter((f) => f.blob);
    for (const f of nowe) f.sciezka = f.sciezka || "img/rowery/" + id + "-" + Math.random().toString(36).slice(2, 8) + ".jpg";
    const zdjecia = foty.map((f) => f.sciezka);
    const pola = {
      id, nazwa, cena: Number($("r-cena").value) || null,
      rozmiar: $("r-rozmiar").value.trim(), opis: $("r-opis").value.trim(), zdjecia,
    };
    const usun = stary ? stary.zdjecia.filter((s) => !zdjecia.includes(s)) : [];
    await zapisz((stary ? "Zmieniony: " : "Dodany: ") + nazwa,
      (l) => (stary ? l.map((x) => (x.id === id ? { ...x, ...pola } : x)) : [{ ...pola, sprzedany: false }, ...l]),
      nowe, usun);
    for (const f of nowe) podglady[f.sciezka] = f.url;
    wyczysc();
    rysujListe();
    powiedz((stary ? "Zmiany zapisane." : "Rower dodany.") + GOTOWE);
  });
});

$("r-zdjecia").addEventListener("change", () => {
  const pliki = [...$("r-zdjecia").files];
  $("r-zdjecia").value = "";
  pracuj("Przygotowuję zdjęcia.", async () => {
    const wolne = MAX_ZDJEC - foty.length;
    try {
      for (const p of pliki.slice(0, wolne)) {
        const blob = await zmniejsz(p);
        foty.push({ blob, url: URL.createObjectURL(blob) });
      }
    } finally {
      rysujMiniatury();
    }
    if (pliki.length > wolne) powiedz("Można dodać najwyżej " + MAX_ZDJEC + " zdjęć. Reszty nie wziąłem.", true);
    else powiedz("");
  });
});

$("anuluj").addEventListener("click", wyczysc);

/* ---------- Wejście i wyjście ---------- */
function wyloguj(czysc) {
  klucz = "";
  localStorage.removeItem("bm-klucz");
  $("klucz").value = "";
  $("panel").hidden = true;
  $("wyloguj").hidden = true;
  $("logowanie").hidden = false;
  if (czysc) powiedz("");
}

async function wejdz(k, pamietaj) {
  klucz = k;
  try {
    await api("git/blobs", "POST", { content: "test", encoding: "utf-8" }); // czy klucz może zapisywać
    rowery = (await stanStrony()).dane;
  } catch (b) {
    klucz = "";
    $("logowanie").hidden = false;
    throw b;
  }
  if (pamietaj) localStorage.setItem("bm-klucz", k);
  $("klucz").value = "";
  $("logowanie").hidden = true;
  $("panel").hidden = false;
  $("wyloguj").hidden = false;
  rysujListe();
  powiedz("");
}

$("form-klucz").addEventListener("submit", (e) => {
  e.preventDefault();
  pracuj("Sprawdzam klucz.", () => wejdz($("klucz").value.trim(), $("pamietaj").checked));
});
$("wyloguj").addEventListener("click", () => { wyczysc(); wyloguj(true); });

const zapamietany = localStorage.getItem("bm-klucz");
if (zapamietany) pracuj("Wczytuję.", () => wejdz(zapamietany, true));
else $("logowanie").hidden = false;
