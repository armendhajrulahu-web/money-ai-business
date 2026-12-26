"use strict";

// =====================================================
// MONEY AI BUSINESS ULTIMATE
// VERSION CORRIGEE
// =====================================================

// Aucun achat ni publication automatique.

// =====================================================
// CONFIGURATION FIREBASE
// =====================================================

const firebaseConfig = {
  apiKey: "AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",
  authDomain: "money-ai-business.firebaseapp.com",
  projectId: "money-ai-business",
  storageBucket: "money-ai-business.firebasestorage.app",
  messagingSenderId: "1041347682051",
  appId: "1:1041347682051:web:13e84c51af596f02bb1336"
};

const ADMIN_UID = "YZrWR0H2xLcgccyQ4nOiqBjmPFg1";

// =====================================================
// OUTILS
// =====================================================

const $ = id => document.getElementById(id);

const text = (id, value) => {
  if ($(id)) {
    $(id).textContent = String(value);
  }
};

const on = (id, event, fn) => {
  $(id)?.addEventListener(event, fn);
};

const msg = e =>
  e?.code || e?.message || String(e);

const copy = x => structuredClone(x);

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

// =====================================================
// PRODUITS INITIAUX
// =====================================================

const initial = () => ({
  products: [
    {
      id: 1,
      nom: "Inventaire Maison PRO Mobile V3.2",
      categorie: "Maison",
      prix: 19.90,
      statut: "Brouillon"
    },
    {
      id: 2,
      nom: "Budget familial Excel",
      categorie: "Maison",
      prix: 14.90,
      statut: "Idée"
    },
    {
      id: 3,
      nom: "Tableau de suivi factures",
      categorie: "Gestion",
      prix: 19.90,
      statut: "Idée"
    }
  ],
  sales: []
});

// =====================================================
// VARIABLES
// =====================================================

let state = initial();

let api = null;
let auth = null;
let db = null;

let user = null;
let admin = false;
let ready = false;

let adminRef = null;
let clientRef = null;

let unsubs = [];

let session = 0;
let revision = 0;
let savedRevision = 0;

let saving = false;

let timer = null;
let retry = null;

// =====================================================
// FILTRAGE DES PRODUITS
// =====================================================

const allowed = items =>
  items.filter(
    p =>
      String(p?.categorie || "")
        .trim()
        .toLowerCase() !== "transport"
  );

// =====================================================
// DIAGNOSTIC
// =====================================================

function report(message, error = false) {
  text(
    "cloudStatus",
    (error ? "❌ " : "✅ ") + message
  );

  if (error) {
    text(
      "authStatus",
      "❌ " + message
    );
  }

  if (error) {
    console.error(message);
  } else {
    console.log(message);
  }
}

// =====================================================
// ERREURS JAVASCRIPT
// =====================================================

window.addEventListener(
  "error",
  e => {
    report(
      "Erreur JavaScript : " +
        (e.message || "inconnue"),
      true
    );
  }
);

window.addEventListener(
  "unhandledrejection",
  e => {
    report(
      "Erreur asynchrone : " +
        msg(e.reason),
      true
    );
  }
);

// =====================================================
// VALIDATION DES DATES
// =====================================================

function validDate(s) {
  if (
    typeof s !== "string" ||
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)
  ) {
    return false;
  }

  const [y, m, d] =
    s.split("-").map(Number);

  const x = new Date(
    Date.UTC(y, m - 1, d)
  );

  return (
    x.getUTCFullYear() === y &&
    x.getUTCMonth() === m - 1 &&
    x.getUTCDate() === d
  );
}

// =====================================================
// VALIDATION DES DONNEES
// =====================================================

function validState(s) {
  if (
    !s ||
    !Array.isArray(s.products) ||
    !Array.isArray(s.sales) ||
    s.products.length > 500 ||
    s.sales.length > 10000
  ) {
    return false;
  }

  const ids = new Set();

  for (const p of s.products) {
    if (
      !p ||
      !Number.isSafeInteger(p.id) ||
      p.id < 1 ||
      ids.has(p.id) ||
      typeof p.nom !== "string" ||
      !p.nom.trim() ||
      p.nom.length > 100 ||
      typeof p.categorie !== "string" ||
      !p.categorie.trim() ||
      p.categorie.length > 40 ||
      !Number.isFinite(p.prix) ||
      p.prix < 0 ||
      p.prix > 100000 ||
      !statuses.includes(p.statut)
    ) {
      return false;
    }

    ids.add(p.id);
  }

  for (const x of s.sales) {
    if (
      !x ||
      !validDate(x.date) ||
      typeof x.commande !== "string" ||
      !x.commande ||
      x.commande.length > 120 ||
      typeof x.produit !== "string" ||
      !x.produit ||
      x.produit.length > 100 ||
      !Number.isFinite(x.montant) ||
      Math.abs(x.montant) > 10000000 ||
      !["CHF", "EUR", "USD"].includes(x.devise)
    ) {
      return false;
    }
  }

  return (
    new TextEncoder()
      .encode(JSON.stringify(s)).length < 900000
  );
}

// =====================================================
// GESTION DES ACCES
// =====================================================

function access(role, yes) {
  const section = $(
    role === "admin"
      ? "dashboard"
      : "client"
  );

  const nav = $(
    role === "admin"
      ? "adminNav"
      : "clientNav"
  );

  if (section) {
    section.hidden = !yes;

    section.classList.toggle(
      "allowed",
      yes
    );
  }

  if (nav) {
    nav.hidden = !yes;
  }

  if (
    !yes &&
    location.hash ===
      "#" + (
        role === "admin"
          ? "dashboard"
          : "client"
      )
  ) {
    location.hash = "#account";
  }
}

// =====================================================
// TABLEAU DE BORD
// =====================================================

function render() {
  const tbody = $("products");

  tbody?.replaceChildren();

  if (admin && tbody) {
    for (const p of state.products) {
      const tr =
        document.createElement("tr");

      for (const v of [
        p.nom,
        p.categorie,
        p.prix.toFixed(2)
      ]) {
        const td =
          document.createElement("td");

        td.textContent = v;
        tr.append(td);
      }

      const td =
        document.createElement("td");

      const sel =
        document.createElement("select");

      for (const s of statuses) {
        const opt =
          document.createElement("option");

        opt.value = s;
        opt.textContent = s;

        sel.append(opt);
      }

      sel.value = p.statut;
      sel.disabled = !ready;

      sel.addEventListener(
        "change",
        () => {
          if (!admin || !ready) {
            return;
          }

          p.statut = sel.value;
          changed();
        }
      );

      td.append(sel);
      tr.append(td);

      const act =
        document.createElement("td");

      const btn =
        document.createElement("button");

      btn.type = "button";
      btn.textContent = "Retirer";
      btn.disabled = !ready;

      btn.addEventListener(
        "click",
        () => {
          if (
            admin &&
            ready &&
            confirm("Retirer ce produit ?")
          ) {
            state.products =
              state.products.filter(
                x => x.id !== p.id
              );

            changed();
          }
        }
      );

      act.append(btn);
      tr.append(act);
      tbody.append(tr);
    }
  }

  text(
    "count",
    admin ? state.products.length : 0
  );

  text(
    "published",
    admin
      ? allowed(state.products)
          .filter(
            p => p.statut === "Publié"
          ).length
      : 0
  );

  text(
    "sales",
    admin ? state.sales.length : 0
  );

  const revenue = admin
    ? state.sales
        .filter(
          x => x.devise === "CHF"
        )
        .reduce(
          (n, x) => n + x.montant,
          0
        )
    : 0;

  text(
    "revenue",
    revenue.toFixed(2)
  );

  document.querySelectorAll(
    "#dashboard input," +
    "#dashboard button," +
    "#dashboard select"
  ).forEach(
    el => {
      el.disabled = !admin || !ready;
    }
  );
}

// =====================================================
// MODIFICATIONS
// =====================================================

function changed() {
  if (
    !admin ||
    !ready ||
    !validState(state)
  ) {
    text(
      "notice",
      "Données invalides ou accès refusé."
    );

    return;
  }

  revision++;

  try {
    localStorage.setItem(
      "mai_ultimate_v2",
      JSON.stringify(state)
    );
  } catch (error) {
    console.warn(error);
  }

  render();

  clearTimeout(timer);
  clearTimeout(retry);

  timer = setTimeout(
    sync,
    700
  );
}

// =====================================================
// SYNCHRONISATION FIRESTORE
// =====================================================

async function sync() {
  if (
    saving ||
    !admin ||
    !ready ||
    !adminRef ||
    !user
  ) {
    return;
  }

  saving = true;

  const sid = session;

  try {
    while (
      savedRevision < revision &&
      sid === session
    ) {
      const r = revision;

      report(
        "Synchronisation Firestore..."
      );

      await api.setDoc(
        adminRef,
        copy(state)
      );

      if (sid !== session) {
        return;
      }

      savedRevision = r;

      report(
        "Données synchronisées."
      );
    }
  } catch (e) {
    report(
      "Synchronisation : " + msg(e),
      true
    );

    if (sid === session) {
      retry = setTimeout(
        sync,
        5000
      );
    }
  } finally {
    saving = false;
  }
}

// =====================================================
// CATALOGUE PUBLIC
// =====================================================

function catalog(products) {
  const box = $("storefront");

  if (!box) {
    return;
  }

  box.replaceChildren();

  const list = allowed(
    Array.isArray(products)
      ? products
      : []
  ).filter(
    p =>
      p &&
      typeof p.nom === "string" &&
      typeof p.categorie === "string" &&
      Number.isFinite(p.prix)
  );

  for (const p of list) {
    const card =
      document.createElement("article");

    card.className = "card";

    const title =
      document.createElement("h3");

    title.textContent = p.nom;

    const category =
      document.createElement("p");

    category.textContent = p.categorie;

    const price =
      document.createElement("p");

    price.className = "price";

    price.textContent =
      p.prix.toFixed(2) + " CHF";

    const btn =
      document.createElement("button");

    btn.type = "button";
    btn.disabled = true;

    btn.textContent =
      "Achat bientôt disponible";

    card.append(
      title,
      category,
      price,
      btn
    );

    box.append(card);
  }

  text(
    "catalogStatus",
    list.length
      ? list.length +
          " produit(s) disponible(s)."
      : "Aucun produit publié."
  );
}

// =====================================================
// TELECHARGEMENT
// =====================================================

function download(name, content, type) {
  const url = URL.createObjectURL(
    new Blob(
      [content],
      { type }
    )
  );

  const a =
    document.createElement("a");

  a.href = url;
  a.download = name;

  document.body.append(a);

  a.click();
  a.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    30000
  );
}

// =====================================================
// IMPORT CSV
// =====================================================

function csvParse(source) {
  const raw = source.replace(
    /^\uFEFF/,
    ""
  );

  const sep = raw
    .split(/\r?\n/)[0]
    .includes(";")
      ? ";"
      : ",";

  const rows = [];

  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];

    if (c === '"') {
      if (
        quoted &&
        raw[i + 1] === '"'
      ) {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (
      !quoted &&
      c === sep
    ) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (c === "\n" || c === "\r")
    ) {
      if (
        c === "\r" &&
        raw[i + 1] === "\n"
      ) {
        i++;
      }

      row.push(field);
      field = "";

      if (
        row.some(
          x => x.trim()
        )
      ) {
        rows.push(row);
      }

      row = [];
    } else {
      field += c;
    }
  }

  if (quoted) {
    throw Error(
      "Guillemets CSV non fermés"
    );
  }

  row.push(field);

  if (
    row.some(
      x => x.trim()
    )
  ) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw Error("CSV vide");
  }

  const headers = rows.shift().map(
    x => x.trim().toLowerCase()
  );

  for (const k of [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ]) {
    if (!headers.includes(k)) {
      throw Error(
        "Colonne manquante : " + k
      );
    }
  }

  return rows.map(values => {
    if (
      values.length !== headers.length
    ) {
      throw Error(
        "Colonnes CSV invalides"
      );
    }

    const x = {};

    headers.forEach(
      (k, i) => {
        x[k] = values[i].trim();
      }
    );

    return {
      date: x.date,
      produit: x.produit,
      montant: Number(
        x.montant.replace(",", ".")
      ),
      devise: x.devise,
      commande: x.commande
    };
  });
}

// =====================================================
// LANGUES
// =====================================================

const translations = {
  fr: [
    "Solutions digitales et agents IA pour le monde entier",
    "Développez votre activité avec l'intelligence artificielle"
  ],

  en: [
    "Digital solutions and AI agents worldwide",
    "Grow your business with artificial intelligence"
  ],

  de: [
    "Digitale Lösungen und KI-Agenten weltweit",
    "Entwickeln Sie Ihr Geschäft mit KI"
  ],

  es: [
    "Soluciones digitales y agentes de IA para todo el mundo",
    "Impulse su negocio con inteligencia artificial"
  ]
};

function language(lang) {
  if (!translations[lang]) {
    lang = "fr";
  }

  document.documentElement.lang = lang;

  text(
    "heroSubtitle",
    translations[lang][0]
  );

  text(
    "heroTitle",
    translations[lang][1]
  );

  if ($("language")) {
    $("language").value = lang;
  }
}

on(
  "language",
  "change",
  e => language(e.target.value)
);

on(
  "clientLanguage",
  "change",
  e => language(e.target.value)
);

// =====================================================
// AJOUTER UN PRODUIT
// =====================================================

on(
  "addProduct",
  "submit",
  e => {
    e.preventDefault();

    if (!admin || !ready) {
      return;
    }

    const nom =
      $("productName")?.value.trim();

    const categorie =
      $("productCategory")?.value.trim();

    const prix = Number(
      $("productPrice")?.value
    );

    if (
      state.products.length >= 500 ||
      !nom ||
      nom.length > 100 ||
      !categorie ||
      categorie.length > 40 ||
      categorie.toLowerCase() ===
        "transport" ||
      !Number.isFinite(prix) ||
      prix < 0 ||
      prix > 100000
    ) {
      text(
        "notice",
        "Produit invalide ou limite atteinte."
      );

      return;
    }

    state.products.push({
      id: Math.max(
        Date.now(),
        ...state.products.map(
          p => p.id + 1
        ),
        1
      ),
      nom,
      categorie,
      prix,
      statut: "Idée"
    });

    changed();

    e.target.reset();

    text(
      "notice",
      "Produit ajouté."
    );
  }
);

// =====================================================
// PUBLICATION MANUELLE
// =====================================================

on(
  "publishCatalog",
  "click",
  async () => {
    if (
      !admin ||
      !ready ||
      !db
    ) {
      return;
    }

    await sync();

    if (
      savedRevision !== revision
    ) {
      text(
        "publishStatus",
        "Synchronisation incomplète."
      );

      return;
    }

    const products = allowed(
      state.products
    )
      .filter(
        p => p.statut === "Publié"
      )
      .map(
        ({ nom, categorie, prix }) => ({
          nom,
          categorie,
          prix
        })
      );

    if (
      !confirm(
        `Publier ${products.length} produit(s) ?`
      )
    ) {
      return;
    }

    try {
      await api.setDoc(
        api.doc(
          db,
          "publicCatalog",
          "products"
        ),
        { products }
      );

      text(
        "publishStatus",
        "Catalogue publié."
      );
    } catch (e) {
      text(
        "publishStatus",
        "Erreur : " + msg(e)
      );
    }
  }
);

// =====================================================
// SAUVEGARDE JSON
// =====================================================

on(
  "backup",
  "click",
  () => {
    if (admin && ready) {
      download(
        "sauvegarde_ultimate.json",
        JSON.stringify(
          state,
          null,
          2
        ),
        "application/json"
      );
    }
  }
);

// =====================================================
// RESTAURATION JSON
// =====================================================

on(
  "restore",
  "change",
  async e => {
    const file =
      e.target.files?.[0];

    e.target.value = "";

    if (
      !admin ||
      !ready ||
      !file
    ) {
      return;
    }

    try {
      if (file.size > 900000) {
        throw Error(
          "Fichier trop volumineux"
        );
      }

      const s = JSON.parse(
        await file.text()
      );

      if (!validState(s)) {
        throw Error(
          "Sauvegarde invalide"
        );
      }

      if (
        !confirm(
          "Remplacer les données actuelles ?"
        )
      ) {
        return;
      }

      state = s;

      changed();

      text(
        "notice",
        "Restauration en cours de synchronisation."
      );
    } catch (err) {
      text(
        "notice",
        msg(err)
      );
    }
  }
);

// =====================================================
// IMPORT CSV
// =====================================================

on(
  "csvFile",
  "change",
  async e => {
    const file =
      e.target.files?.[0];

    e.target.value = "";

    if (
      !admin ||
      !ready ||
      !file
    ) {
      return;
    }

    try {
      if (file.size > 900000) {
        throw Error(
          "CSV trop volumineux"
        );
      }

      const rows = csvParse(
        await file.text()
      );

      const next = copy(state);

      const ids = new Set(
        next.sales.map(
          x => x.commande
        )
      );

      let count = 0;

      for (const row of rows) {
        if (
          !ids.has(row.commande)
        ) {
          next.sales.push(row);

          ids.add(
            row.commande
          );

          count++;
        }
      }

      if (!validState(next)) {
        throw Error(
          "Ventes invalides"
        );
      }

      state = next;

      if (count) {
        changed();
      }

      text(
        "notice",
        count +
          " vente(s) importée(s)."
      );
    } catch (err) {
      text(
        "notice",
        msg(err)
      );
    }
  }
);

// =====================================================
// EXPORT CSV
// =====================================================

on(
  "exportCSV",
  "click",
  () => {
    if (!admin || !ready) {
      return;
    }

    const q = x =>
      '"' +
      String(x).replace(
        /"/g,
        '""'
      ) +
      '"';

    const rows = [
      [
        "date",
        "produit",
        "montant",
        "devise",
        "commande"
      ],
      ...state.sales.map(
        s => [
          s.date,
          s.produit,
          s.montant,
          s.devise,
          s.commande
        ]
      )
    ];

    download(
      "ventes_ultimate.csv",
      "\uFEFF" +
        rows.map(
          r =>
            r.map(q).join(";")
        ).join("\r\n"),
      "text/csv;charset=utf-8"
    );
  }
);

// =====================================================
// PROFIL CLIENT
// =====================================================

on(
  "clientProfileForm",
  "submit",
  async e => {
    e.preventDefault();

    if (
      !user ||
      !clientRef
    ) {
      return;
    }

    const sid = session;

    const p = {
      displayName:
        $("clientName")?.value.trim(),
      language:
        $("clientLanguage")?.value
    };

    if (
      !p.displayName ||
      p.displayName.length > 80 ||
      !translations[p.language]
    ) {
      text(
        "clientStatus",
        "Profil invalide."
      );

      return;
    }

    try {
      text(
        "clientStatus",
        "Enregistrement..."
      );

      await api.setDoc(
        clientRef,
        p
      );

      if (sid === session) {
        text(
          "clientStatus",
          "Profil synchronisé."
        );
      }
    } catch (err) {
      text(
        "clientStatus",
        msg(err)
      );
    }
  }
);

// =====================================================
// AUTHENTIFICATION
// =====================================================

async function login(
  e,
  register = false
) {
  e.preventDefault();

  if (!auth) {
    text(
      "authStatus",
      "Firebase non prêt."
    );

    return;
  }

  const email = $(
    register
      ? "registerEmail"
      : "loginEmail"
  )?.value.trim();

  const password = $(
    register
      ? "registerPassword"
      : "loginPassword"
  )?.value;

  if (!email || !password) {
    return;
  }

  try {
    text(
      "authStatus",
      "Connexion en cours..."
    );

    if (register) {
      await api
        .createUserWithEmailAndPassword(
          auth,
          email,
          password
        );
    } else {
      await api
        .signInWithEmailAndPassword(
          auth,
          email,
          password
        );
    }

    text(
      "authStatus",
      "Authentification réussie."
    );
  } catch (err) {
    text(
      "authStatus",
      "Erreur : " + msg(err)
    );
  }
}

on(
  "loginForm",
  "submit",
  e => login(e)
);

on(
  "registerForm",
  "submit",
  e => login(e, true)
);

// =====================================================
// DECONNEXION
// =====================================================

async function logout() {
  if (!auth) {
    return;
  }

  try {
    await api.signOut(auth);
  } catch (e) {
    text(
      "authStatus",
      msg(e)
    );
  }
}

on(
  "logoutButton",
  "click",
  logout
);

on(
  "logout",
  "click",
  logout
);

// =====================================================
// NETTOYAGE SESSION
// =====================================================

function cleanup() {
  clearTimeout(timer);
  clearTimeout(retry);

  for (const fn of unsubs) {
    fn();
  }

  unsubs = [];

  user = null;
  admin = false;
  ready = false;

  adminRef = null;
  clientRef = null;

  revision = 0;
  savedRevision = 0;

  state = initial();

  access(
    "admin",
    false
  );

  access(
    "client",
    false
  );

  render();
}

// =====================================================
// ECOUTE ADMINISTRATEUR
// =====================================================

function watchAdmin(sid) {
  adminRef = api.doc(
    db,
    "users",
    user.uid,
    "private",
    "dashboard"
  );

  let first = true;

  unsubs.push(
    api.onSnapshot(
      adminRef,

      snap => {
        if (sid !== session) {
          return;
        }

        if (
          !first &&
          (
            saving ||
            revision !== savedRevision
          )
        ) {
          return;
        }

        first = false;

        if (snap.exists()) {
          if (
            !validState(snap.data())
          ) {
            ready = false;

            report(
              "Données distantes invalides.",
              true
            );

            render();
            return;
          }

          state = copy(
            snap.data()
          );
        } else {
          state = initial();
        }

        revision = 0;
        savedRevision = 0;

        ready = true;

        access(
          "admin",
          true
        );

        render();

        report(
          snap.exists()
            ? "Tableau de bord chargé."
            : "Tableau de bord prêt (non enregistré)."
        );
      },

      e => {
        report(
          "Lecture administrateur : " +
            msg(e),
          true
        );
      }
    )
  );
}

// =====================================================
// ECOUTE PROFIL CLIENT
// =====================================================

function watchClient(sid) {
  clientRef = api.doc(
    db,
    "clients",
    user.uid,
    "profile",
    "info"
  );

  unsubs.push(
    api.onSnapshot(
      clientRef,

      snap => {
        if (sid !== session) {
          return;
        }

        const p = snap.data();

        if (
          p &&
          typeof p.displayName === "string" &&
          translations[p.language]
        ) {
          if ($("clientName")) {
            $("clientName").value =
              p.displayName;
          }

          if ($("clientLanguage")) {
            $("clientLanguage").value =
              p.language;
          }

          language(
            p.language
          );
        }

        text(
          "clientStatus",
          p
            ? "Profil chargé."
            : "Profil à compléter."
        );
      },

      e => {
        text(
          "clientStatus",
          "Erreur : " + msg(e)
        );
      }
    )
  );
}

// =====================================================
// DEMARRAGE FIREBASE
// =====================================================

async function start() {
  language("fr");

  access(
    "admin",
    false
  );

  access(
    "client",
    false
  );

  render();

  text(
    "authStatus",
    "Démarrage Firebase..."
  );

  try {
    // FIREBASE APP

    report(
      "Chargement Firebase App..."
    );

    const appModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"
    );

    // FIREBASE AUTHENTICATION

    report(
      "Chargement Firebase Authentication..."
    );

    const authModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"
    );

    // FIREBASE FIRESTORE

    report(
      "Chargement Firebase Firestore..."
    );

    const storeModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js"
    );

    // REGROUPER LES MODULES

    api = {
      ...appModule,
      ...authModule,
      ...storeModule
    };

    // INITIALISATION

    const app =
      api.initializeApp(
        firebaseConfig
      );

    auth =
      api.getAuth(app);

    db =
      api.getFirestore(app);

    report(
      "Firebase initialisé."
    );

    // CATALOGUE PUBLIC

    api.onSnapshot(
      api.doc(
        db,
        "publicCatalog",
        "products"
      ),

      snap => {
        catalog(
          snap.data()?.products || []
        );
      },

      e => {
        text(
          "catalogStatus",
          "Erreur : " + msg(e)
        );
      }
    );

    // AUTHENTIFICATION

    api.onAuthStateChanged(
      auth,

      u => {
        session++;

        cleanup();

        user = u;

        const sid = session;

        if (!u) {
          text(
            "authStatus",
            "Non connecté."
          );

          text(
            "roleStatus",
            "Aucun utilisateur connecté."
          );

          report(
            "Firebase prêt. Aucun utilisateur connecté."
          );

          return;
        }

        admin =
          u.uid === ADMIN_UID;

        access(
          "client",
          true
        );

        text(
          "authStatus",
          admin
            ? "Administrateur connecté."
            : "Client connecté."
        );

        text(
          "roleStatus",
          admin
            ? "Administrateur authentifié."
            : "Client authentifié."
        );

        report(
          "Utilisateur authentifié."
        );

        watchClient(sid);

        if (admin) {
          watchAdmin(sid);
        }
      },

      e => {
        report(
          "Authentification : " +
            msg(e),
          true
        );
      }
    );

  } catch (e) {
    report(
      "Démarrage Firebase : " +
        msg(e),
      true
    );
  }
}

// =====================================================
// LANCEMENT
// =====================================================

start();
