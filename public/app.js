"use strict";

// MONEY AI BUSINESS ULTIMATE
// Version avec diagnostic Firebase
// Aucun achat ni publication automatique.

// ============================================
// CONFIGURATION
// ============================================

const firebaseConfig = {
  apiKey: "AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",
  authDomain: "money-ai-business.firebaseapp.com",
  projectId: "money-ai-business",
  storageBucket: "money-ai-business.firebasestorage.app",
  messagingSenderId: "1041347682051",
  appId: "1:1041347682051:web:13e84c51af596f02bb1336"
};

const ADMIN_UID = "YZrWR0H2xLcgccyQ4nOiqBjmPFg1";

const STORAGE_KEY = "mai_ultimate_v2";

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

// ============================================
// OUTILS
// ============================================

const $ = id => document.getElementById(id);

function text(id, value) {
  const element = $(id);
  if (element) element.textContent = String(value);
}

function on(id, event, callback) {
  const element = $(id);
  if (element) element.addEventListener(event, callback);
}

function errorMessage(error) {
  return error?.code || error?.message || String(error);
}

function clone(value) {
  return structuredClone(value);
}

function report(message, error = false) {
  const result = (error ? "❌ " : "✅ ") + message;

  text("cloudStatus", result);

  if (error) {
    text("authStatus", result);
    console.error(result);
  } else {
    console.log(result);
  }
}

window.addEventListener("error", event => {
  report(
    "Erreur JavaScript : " +
    (event.message || "inconnue"),
    true
  );
});

window.addEventListener("unhandledrejection", event => {
  report(
    "Erreur asynchrone : " +
    errorMessage(event.reason),
    true
  );
});

// ============================================
// DONNEES INITIALES
// ============================================

function initialState() {
  return {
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
  };
}

// ============================================
// VARIABLES
// ============================================

let state = initialState();

let api = null;
let auth = null;
let db = null;

let user = null;
let admin = false;
let ready = false;

let adminRef = null;
let clientRef = null;

let subscriptions = [];

let session = 0;
let revision = 0;
let savedRevision = 0;

let saving = false;
let saveTimer = null;
let retryTimer = null;

// ============================================
// VALIDATION
// ============================================

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validState(data) {
  if (
    !data ||
    !Array.isArray(data.products) ||
    !Array.isArray(data.sales) ||
    data.products.length > 500 ||
    data.sales.length > 10000
  ) {
    return false;
  }

  const ids = new Set();

  for (const p of data.products) {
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

  for (const sale of data.sales) {
    if (
      !sale ||
      !validDate(sale.date) ||
      typeof sale.commande !== "string" ||
      !sale.commande ||
      sale.commande.length > 120 ||
      typeof sale.produit !== "string" ||
      !sale.produit ||
      sale.produit.length > 100 ||
      !Number.isFinite(sale.montant) ||
      Math.abs(sale.montant) > 10000000 ||
      !["CHF", "EUR", "USD"].includes(sale.devise)
    ) {
      return false;
    }
  }

  return new TextEncoder()
    .encode(JSON.stringify(data)).length < 900000;
}

// ============================================
// FILTRAGE
// ============================================

function allowedProducts(products) {
  return products.filter(product =>
    String(product?.categorie || "")
      .trim()
      .toLowerCase() !== "transport"
  );
}

// ============================================
// ACCES
// ============================================

function setAccess(role, allowed) {
  const sectionId =
    role === "admin" ? "dashboard" : "client";

  const navId =
    role === "admin" ? "adminNav" : "clientNav";

  const section = $(sectionId);
  const nav = $(navId);

  if (section) {
    section.hidden = !allowed;
    section.classList.toggle("allowed", allowed);
  }

  if (nav) nav.hidden = !allowed;

  if (
    !allowed &&
    location.hash === "#" + sectionId
  ) {
    location.hash = "#account";
  }
}

// ============================================
// TABLEAU DE BORD
// ============================================

function renderDashboard() {
  const tbody = $("products");

  if (tbody) tbody.replaceChildren();

  if (admin && tbody) {
    for (const product of state.products) {
      const row = document.createElement("tr");

      for (const value of [
        product.nom,
        product.categorie,
        product.prix.toFixed(2)
      ]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      }

      const statusCell = document.createElement("td");
      const select = document.createElement("select");

      for (const status of statuses) {
        const option = document.createElement("option");
        option.value = status;
        option.textContent = status;
        select.appendChild(option);
      }

      select.value = product.statut;
      select.disabled = !ready;

      select.addEventListener("change", () => {
        if (!admin || !ready) return;

        product.statut = select.value;
        markChanged();
      });

      statusCell.appendChild(select);
      row.appendChild(statusCell);

      const actionCell = document.createElement("td");
      const button = document.createElement("button");

      button.type = "button";
      button.textContent = "Retirer";
      button.disabled = !ready;

      button.addEventListener("click", () => {
        if (!admin || !ready) return;

        if (!confirm("Retirer ce produit ?")) return;

        state.products = state.products.filter(
          p => p.id !== product.id
        );

        markChanged();
      });

      actionCell.appendChild(button);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    }
  }

  text("count", admin ? state.products.length : 0);

  text(
    "published",
    admin
      ? allowedProducts(state.products)
          .filter(p => p.statut === "Publié").length
      : 0
  );

  text("sales", admin ? state.sales.length : 0);

  const revenue = admin
    ? state.sales
        .filter(s => s.devise === "CHF")
        .reduce((sum, s) => sum + s.montant, 0)
    : 0;

  text("revenue", revenue.toFixed(2));

  document.querySelectorAll(
    "#dashboard input, #dashboard button, #dashboard select"
  ).forEach(element => {
    element.disabled = !admin || !ready;
  });
}

// ============================================
// SYNCHRONISATION
// ============================================

function markChanged() {
  if (!admin || !ready) return;

  if (!validState(state)) {
    text("notice", "Données invalides.");
    return;
  }

  revision++;

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    console.warn(error);
  }

  renderDashboard();

  clearTimeout(saveTimer);
  clearTimeout(retryTimer);

  saveTimer = setTimeout(syncFirestore, 700);
}

async function syncFirestore() {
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
  const currentSession = session;

  try {
    while (
      savedRevision < revision &&
      currentSession === session
    ) {
      const currentRevision = revision;

      report("Synchronisation Firestore...");

      await api.setDoc(
        adminRef,
        clone(state)
      );

      if (currentSession !== session) return;

      savedRevision = currentRevision;

      report("Données synchronisées.");
    }
  } catch (error) {
    report(
      "Synchronisation : " + errorMessage(error),
      true
    );

    if (currentSession === session) {
      retryTimer = setTimeout(syncFirestore, 5000);
    }
  } finally {
    saving = false;
  }
}

// ============================================
// CATALOGUE
// ============================================

function renderCatalog(products) {
  const storefront = $("storefront");
  if (!storefront) return;

  storefront.replaceChildren();

  const list = allowedProducts(
    Array.isArray(products) ? products : []
  ).filter(p =>
    p &&
    typeof p.nom === "string" &&
    typeof p.categorie === "string" &&
    Number.isFinite(p.prix)
  );

  for (const product of list) {
    const card = document.createElement("article");
    card.className = "card";

    const title = document.createElement("h3");
    title.textContent = product.nom;

    const category = document.createElement("p");
    category.textContent = product.categorie;

    const price = document.createElement("p");
    price.className = "price";
    price.textContent = product.prix.toFixed(2) + " CHF";

    const button = document.createElement("button");
    button.type = "button";
    button.disabled = true;
    button.textContent = "Achat bientôt disponible";

    card.append(title, category, price, button);
    storefront.appendChild(card);
  }

  text(
    "catalogStatus",
    list.length
      ? `${list.length} produit(s) disponible(s).`
      : "Aucun produit publié."
  );
}

// ============================================
// TELECHARGEMENT
// ============================================

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// ============================================
// CSV
// ============================================

function parseCSV(source) {
  const clean = source.replace(/^\uFEFF/, "");

  const separator = clean.split(/\r?\n/)[0]
    .includes(";") ? ";" : ",";

  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];

    if (char === '"') {
      if (quoted && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === separator) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (char === "\n" || char === "\r")
    ) {
      if (
        char === "\r" &&
        clean[i + 1] === "\n"
      ) {
        i++;
      }

      row.push(field);
      field = "";

      if (row.some(value => value.trim())) {
        rows.push(row);
      }

      row = [];
    } else {
      field += char;
    }
  }

  if (quoted) {
    throw new Error("Guillemets CSV non fermés.");
  }

  row.push(field);

  if (row.some(value => value.trim())) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("CSV vide.");
  }

  const headers = rows.shift().map(
    value => value.trim().toLowerCase()
  );

  for (const key of [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ]) {
    if (!headers.includes(key)) {
      throw new Error("Colonne manquante : " + key);
    }
  }

  return rows.map(values => {
    if (values.length !== headers.length) {
      throw new Error("Colonnes CSV invalides.");
    }

    const sale = {};

    headers.forEach((key, index) => {
      sale[key] = values[index].trim();
    });

    return {
      date: sale.date,
      produit: sale.produit,
      montant: Number(
        sale.montant.replace(",", ".")
      ),
      devise: sale.devise,
      commande: sale.commande
    };
  });
}

// ============================================
// LANGUES
// ============================================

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

function applyLanguage(language) {
  const lang = translations[language] ? language : "fr";

  document.documentElement.lang = lang;

  text("heroSubtitle", translations[lang][0]);
  text("heroTitle", translations[lang][1]);

  if ($("language")) $("language").value = lang;
}

on("language", "change", event => {
  applyLanguage(event.target.value);
});

on("clientLanguage", "change", event => {
  applyLanguage(event.target.value);
});

// ============================================
// AJOUTER UN PRODUIT
// ============================================

on("addProduct", "submit", event => {
  event.preventDefault();

  if (!admin || !ready) return;

  const nom = $("productName")?.value.trim();
  const categorie = $("productCategory")?.value.trim();
  const prix = Number($("productPrice")?.value);

  if (
    state.products.length >= 500 ||
    !nom ||
    nom.length > 100 ||
    !categorie ||
    categorie.length > 40 ||
    categorie.toLowerCase() === "transport" ||
    !Number.isFinite(prix) ||
    prix < 0 ||
    prix > 100000
  ) {
    text("notice", "Produit invalide ou limite atteinte.");
    return;
  }

  state.products.push({
    id: Math.max(
      Date.now(),
      ...state.products.map(p => p.id + 1),
      1
    ),
    nom,
    categorie,
    prix,
    statut: "Idée"
  });

  markChanged();
  event.target.reset();

  text("notice", "Produit ajouté.");
});

// ============================================
// PUBLICATION MANUELLE
// ============================================

on("publishCatalog", "click", async () => {
  if (!admin || !ready || !db) return;

  await syncFirestore();

  if (savedRevision !== revision) {
    text(
      "publishStatus",
      "Synchronisation incomplète."
    );
    return;
  }

  const products = allowedProducts(state.products)
    .filter(p => p.statut === "Publié")
    .map(({ nom, categorie, prix }) => ({
      nom,
      categorie,
      prix
    }));

  if (
    !confirm(
      `Publier ${products.length} produit(s) ?`
    )
  ) {
    return;
  }

  try {
    await api.setDoc(
      api.doc(db, "publicCatalog", "products"),
      { products }
    );

    text("publishStatus", "Catalogue publié.");
  } catch (error) {
    text(
      "publishStatus",
      "Erreur : " + errorMessage(error)
    );
  }
});

// ============================================
// SAUVEGARDE JSON
// ============================================

on("backup", "click", () => {
  if (!admin || !ready) return;

  downloadFile(
    "sauvegarde_ultimate.json",
    JSON.stringify(state, null, 2),
    "application/json"
  );
});

// ============================================
// RESTAURATION JSON
// ============================================

on("restore", "change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 900000) {
      throw new Error("Fichier trop volumineux.");
    }

    const restored = JSON.parse(await file.text());

    if (!validState(restored)) {
      throw new Error("Sauvegarde invalide.");
    }

    if (!confirm("Remplacer les données actuelles ?")) {
      return;
    }

    state = restored;
    markChanged();

    text(
      "notice",
      "Restauration en cours de synchronisation."
    );
  } catch (error) {
    text("notice", errorMessage(error));
  }
});

// ============================================
// IMPORTATION CSV
// ============================================

on("csvFile", "change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 900000) {
      throw new Error("CSV trop volumineux.");
    }

    const imported = parseCSV(await file.text());
    const next = clone(state);

    const existing = new Set(
      next.sales.map(s => s.commande)
    );

    let count = 0;

    for (const sale of imported) {
      if (!existing.has(sale.commande)) {
        next.sales.push(sale);
        existing.add(sale.commande);
        count++;
      }
    }

    if (!validState(next)) {
      throw new Error("Ventes invalides.");
    }

    state = next;

    if (count) markChanged();

    text("notice", `${count} vente(s) importée(s).`);
  } catch (error) {
    text("notice", errorMessage(error));
  }
});

// ============================================
// EXPORTATION CSV
// ============================================

on("exportCSV", "click", () => {
  if (!admin || !ready) return;

  const quote = value =>
    '"' + String(value).replace(/"/g, '""') + '"';

  const rows = [
    ["date", "produit", "montant", "devise", "commande"],
    ...state.sales.map(s => [
      s.date,
      s.produit,
      s.montant,
      s.devise,
      s.commande
    ])
  ];

  const csv = "\uFEFF" + rows
    .map(row => row.map(quote).join(";"))
    .join("\r\n");

  downloadFile(
    "ventes_ultimate.csv",
    csv,
    "text/csv;charset=utf-8"
  );
});

// ============================================
// PROFIL CLIENT
// ============================================

on("clientProfileForm", "submit", async event => {
  event.preventDefault();

  if (!user || !clientRef) return;

  const currentSession = session;

  const profile = {
    displayName: $("clientName")?.value.trim(),
    language: $("clientLanguage")?.value
  };

  if (
    !profile.displayName ||
    profile.displayName.length > 80 ||
    !translations[profile.language]
  ) {
    text("clientStatus", "Profil invalide.");
    return;
  }

  try {
    text("clientStatus", "Enregistrement...");

    await api.setDoc(clientRef, profile);

    if (currentSession === session) {
      text("clientStatus", "Profil synchronisé.");
    }
  } catch (error) {
    text("clientStatus", errorMessage(error));
  }
});

// ============================================
// CONNEXION ET INSCRIPTION
// ============================================

async function login(event, register = false) {
  event.preventDefault();

  if (!auth) {
    text("authStatus", "Firebase non prêt.");
    return;
  }

  const email = $(
    register ? "registerEmail" : "loginEmail"
  )?.value.trim();

  const password = $(
    register ? "registerPassword" : "loginPassword"
  )?.value;

  if (!email || !password) {
    text("authStatus", "Identifiants requis.");
    return;
  }

  try {
    text("authStatus", "Authentification en cours...");

    if (register) {
      await api.createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
    } else {
      await api.signInWithEmailAndPassword(
        auth,
        email,
        password
      );
    }

    text("authStatus", "Authentification réussie.");
  } catch (error) {
    text(
      "authStatus",
      "Erreur : " + errorMessage(error)
    );
  }
}

on("loginForm", "submit", event => {
  login(event);
});

on("registerForm", "submit", event => {
  login(event, true);
});

// ============================================
// DECONNEXION
// ============================================

async function logout() {
  if (!auth) return;

  try {
    await api.signOut(auth);
  } catch (error) {
    text("authStatus", errorMessage(error));
  }
}

on("logoutButton", "click", logout);
on("logout", "click", logout);

// ============================================
// NETTOYAGE SESSION
// ============================================

function cleanupSession() {
  clearTimeout(saveTimer);
  clearTimeout(retryTimer);

  for (const unsubscribe of subscriptions) {
    unsubscribe();
  }

  subscriptions = [];

  user = null;
  admin = false;
  ready = false;

  adminRef = null;
  clientRef = null;

  revision = 0;
  savedRevision = 0;

  state = initialState();

  setAccess("admin", false);
  setAccess("client", false);

  renderDashboard();
}

// ============================================
// ECOUTE ADMINISTRATEUR
// ============================================

function watchAdmin(currentSession) {
  adminRef = api.doc(
    db,
    "users",
    user.uid,
    "private",
    "dashboard"
  );

  let first = true;

  const unsubscribe = api.onSnapshot(
    adminRef,

    snapshot => {
      if (currentSession !== session) return;

      if (
        !first &&
        (saving || revision !== savedRevision)
      ) {
        return;
      }

      first = false;

      if (snapshot.exists()) {
        if (!validState(snapshot.data())) {
          ready = false;
          report("Données distantes invalides.", true);
          renderDashboard();
          return;
        }

        state = clone(snapshot.data());
      } else {
        state = initialState();
      }

      revision = 0;
      savedRevision = 0;
      ready = true;

      setAccess("admin", true);
      renderDashboard();

      report(
        snapshot.exists()
          ? "Tableau de bord chargé."
          : "Tableau de bord prêt, non enregistré."
      );
    },

    error => {
      ready = false;
      renderDashboard();

      report(
        "Lecture administrateur : " +
        errorMessage(error),
        true
      );
    }
  );

  subscriptions.push(unsubscribe);
}

// ============================================
// ECOUTE PROFIL CLIENT
// ============================================

function watchClient(currentSession) {
  clientRef = api.doc(
    db,
    "clients",
    user.uid,
    "profile",
    "info"
  );

  const unsubscribe = api.onSnapshot(
    clientRef,

    snapshot => {
      if (currentSession !== session) return;

      const profile = snapshot.data();

      if (
        profile &&
        typeof profile.displayName === "string" &&
        translations[profile.language]
      ) {
        if ($("clientName")) {
          $("clientName").value = profile.displayName;
        }

        if ($("clientLanguage")) {
          $("clientLanguage").value = profile.language;
        }

        applyLanguage(profile.language);
      }

      text(
        "clientStatus",
        profile ? "Profil chargé." : "Profil à compléter."
      );
    },

    error => {
      text(
        "clientStatus",
        "Erreur : " + errorMessage(error)
      );
    }
  );

  subscriptions.push(unsubscribe);
}

// ============================================
// DEMARRAGE FIREBASE
// ============================================

async function startFirebase() {
  applyLanguage("fr");

  setAccess("admin", false);
  setAccess("client", false);

  renderDashboard();

  text("authStatus", "Démarrage Firebase...");

  try {
    // ETAPE 1 : FIREBASE APP

    report("Chargement Firebase App...");

    const appModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"
    );

    // ETAPE 2 : AUTHENTICATION

    report("Chargement Firebase Authentication...");

    const authModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"
    );

    // ETAPE 3 : FIRESTORE

    report("Chargement Firebase Firestore...");

    const firestoreModule = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js"
    );

    // ETAPE 4 : REGROUPER LES MODULES

    api = {
      ...appModule,
      ...authModule,
      ...firestoreModule
    };

    // ETAPE 5 : INITIALISATION

    const app = api.initializeApp(firebaseConfig);

    auth = api.getAuth(app);
    db = api.getFirestore(app);

    report("Firebase initialisé.");

    // ETAPE 6 : CATALOGUE PUBLIC

    api.onSnapshot(
      api.doc(db, "publicCatalog", "products"),

      snapshot => {
        renderCatalog(
          snapshot.data()?.products || []
        );
      },

      error => {
        text(
          "catalogStatus",
          "Erreur : " + errorMessage(error)
        );
      }
    );

    // ETAPE 7 : AUTHENTIFICATION

    api.onAuthStateChanged(
      auth,

      currentUser => {
        session++;

        cleanupSession();

        user = currentUser;

        const currentSession = session;

        if (!user) {
          text("authStatus", "Non connecté.");

          text(
            "roleStatus",
            "Aucun utilisateur connecté."
          );

          report(
            "Firebase prêt. Aucun utilisateur connecté."
          );

          return;
        }

        admin = user.uid === ADMIN_UID;

        setAccess("client", true);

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

        report("Utilisateur authentifié.");

        watchClient(currentSession);

        if (admin) {
          watchAdmin(currentSession);
        }
      },

      error => {
        report(
          "Authentification : " +
          errorMessage(error),
          true
        );
      }
    );

  } catch (error) {
    report(
      "Démarrage Firebase : " +
      errorMessage(error),
      true
    );
  }
}

// ============================================
// LANCEMENT DE L'APPLICATION
// ============================================

startFirebase();
