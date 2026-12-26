"use strict";

/*
=====================================================
 MONEY AI BUSINESS ULTIMATE
 VERSION CORRIGEE AVEC DIAGNOSTIC FIREBASE
=====================================================

 Fonctions :
 - Firebase Authentication
 - Firestore
 - Administration
 - Profils clients
 - Catalogue public
 - Gestion des produits
 - Importation CSV
 - Exportation CSV
 - Sauvegarde JSON
 - Restauration JSON
 - Synchronisation automatique
 - Diagnostic visible sur Android
 - Quatre langues

 Aucun achat automatique.
 Aucune publication automatique.
 Aucune suppression automatique de Firestore.
=====================================================
*/

// =====================================================
// CONFIGURATION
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

const STORAGE_KEY = "mai_ultimate_v2";

const FIREBASE_VERSION = "13.5.1";

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

// =====================================================
// VARIABLES FIREBASE
// =====================================================

let firebaseApp = null;
let auth = null;
let db = null;

let firebaseModules = null;

let currentUser = null;
let isAdmin = false;
let adminReady = false;

let adminRef = null;
let clientRef = null;

let unsubscribeAdmin = null;
let unsubscribeClient = null;
let unsubscribeCatalog = null;

let sessionId = 0;

let revision = 0;
let savedRevision = 0;

let saving = false;
let saveTimer = null;
let retryTimer = null;
let retryDelay = 2000;

// =====================================================
// OUTILS HTML
// =====================================================

function $(id) {
  return document.getElementById(id);
}

function text(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = String(value);
  }
}

function on(id, eventName, callback) {
  const element = $(id);

  if (element) {
    element.addEventListener(
      eventName,
      callback
    );
  }
}

function errorMessage(error) {
  if (!error) {
    return "Erreur inconnue";
  }

  return error.message ||
    error.code ||
    String(error);
}

function clone(value) {
  return structuredClone(value);
}

// =====================================================
// DIAGNOSTIC FIREBASE
// =====================================================

let diagnosticStep = "Démarrage";

function diagnostic(message, type = "info") {
  const prefix = {
    info: "ℹ️",
    success: "✅",
    warning: "⚠️",
    error: "❌"
  }[type] || "ℹ️";

  const result = `${prefix} ${message}`;

  console.log(
    "[MONEY AI BUSINESS]",
    result
  );

  text("cloudStatus", result);

  if (type === "error") {
    text("authStatus", result);
  }
}

function setDiagnosticStep(step) {
  diagnosticStep = step;

  diagnostic(
    `Diagnostic : ${step}`
  );
}

function showError(error, context = "") {
  const message = errorMessage(error);

  diagnostic(
    `${context} : ${message}`,
    "error"
  );

  console.error(
    "[MONEY AI BUSINESS]",
    context,
    error
  );
}

// =====================================================
// CAPTURE DES ERREURS
// =====================================================

window.addEventListener(
  "error",
  event => {
    showError(
      event.error || event.message,
      "Erreur JavaScript"
    );
  }
);

window.addEventListener(
  "unhandledrejection",
  event => {
    showError(
      event.reason,
      "Erreur asynchrone"
    );
  }
);

// =====================================================
// PRODUITS INITIAUX
// =====================================================

const defaultProducts = [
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
];

function initialState() {
  return {
    products: clone(defaultProducts),
    sales: []
  };
}

let state = initialState();

// =====================================================
// VALIDATION DES DATES
// =====================================================

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const [year, month, day] =
    value.split("-").map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// =====================================================
// VALIDATION DES PRODUITS
// =====================================================

function validProduct(product) {
  return (
    product &&
    Number.isSafeInteger(product.id) &&
    product.id > 0 &&
    typeof product.nom === "string" &&
    product.nom.trim().length > 0 &&
    product.nom.length <= 100 &&
    typeof product.categorie === "string" &&
    product.categorie.trim().length > 0 &&
    product.categorie.length <= 40 &&
    typeof product.prix === "number" &&
    Number.isFinite(product.prix) &&
    product.prix >= 0 &&
    product.prix <= 100000 &&
    statuses.includes(product.statut)
  );
}

function isTransport(product) {
  return String(
    product?.categorie || ""
  ).trim().toLowerCase() === "transport";
}

function allowedProducts(products) {
  return products.filter(
    product => !isTransport(product)
  );
}

// =====================================================
// VALIDATION DES VENTES
// =====================================================

function validSale(sale) {
  return (
    sale &&
    validDate(sale.date) &&
    typeof sale.commande === "string" &&
    sale.commande.length > 0 &&
    sale.commande.length <= 120 &&
    typeof sale.produit === "string" &&
    sale.produit.length > 0 &&
    sale.produit.length <= 100 &&
    typeof sale.montant === "number" &&
    Number.isFinite(sale.montant) &&
    Math.abs(sale.montant) <= 10000000 &&
    ["CHF", "EUR", "USD"].includes(
      sale.devise
    )
  );
}

// =====================================================
// VALIDATION GENERALE
// =====================================================

function validState(data) {
  if (
    !data ||
    !Array.isArray(data.products) ||
    !Array.isArray(data.sales)
  ) {
    return false;
  }

  if (
    data.products.length > 500 ||
    data.sales.length > 10000
  ) {
    return false;
  }

  const ids = new Set();

  for (const product of data.products) {
    if (
      !validProduct(product) ||
      ids.has(product.id)
    ) {
      return false;
    }

    ids.add(product.id);
  }

  if (!data.sales.every(validSale)) {
    return false;
  }

  const size = new TextEncoder().encode(
    JSON.stringify(data)
  ).length;

  return size < 900000;
}

// =====================================================
// PROFILS CLIENTS
// =====================================================

function validProfile(profile) {
  return (
    profile &&
    typeof profile.displayName === "string" &&
    profile.displayName.trim().length > 0 &&
    profile.displayName.length <= 80 &&
    ["fr", "en", "de", "es"].includes(
      profile.language
    )
  );
}

// =====================================================
// GESTION DES ACCES
// =====================================================

function setAccess(role, allowed) {
  const sectionId =
    role === "admin"
      ? "dashboard"
      : "client";

  const navigationId =
    role === "admin"
      ? "adminNav"
      : "clientNav";

  const section = $(sectionId);
  const navigation = $(navigationId);

  if (section) {
    section.hidden = !allowed;

    section.classList.toggle(
      "allowed",
      allowed
    );
  }

  if (navigation) {
    navigation.hidden = !allowed;
  }

  if (
    !allowed &&
    location.hash === "#" + sectionId
  ) {
    location.hash = "#account";
  }
}

function updateRoleStatus() {
  if (!currentUser) {
    text(
      "roleStatus",
      "🔒 Aucun utilisateur connecté."
    );

    return;
  }

  if (isAdmin) {
    text(
      "roleStatus",
      "👑 Administrateur authentifié."
    );
  } else {
    text(
      "roleStatus",
      "👤 Client authentifié."
    );
  }
}

// =====================================================
// TABLEAU DE BORD
// =====================================================

function renderDashboard() {
  const table = $("products");

  if (table) {
    table.replaceChildren();

    if (isAdmin) {
      for (const product of state.products) {
        const row =
          document.createElement("tr");

        const values = [
          product.nom,
          product.categorie,
          product.prix.toFixed(2)
        ];

        for (const value of values) {
          const cell =
            document.createElement("td");

          cell.textContent = value;

          row.appendChild(cell);
        }

        const statusCell =
          document.createElement("td");

        const select =
          document.createElement("select");

        for (const status of statuses) {
          const option =
            document.createElement("option");

          option.value = status;
          option.textContent = status;

          select.appendChild(option);
        }

        select.value = product.statut;
        select.disabled = !adminReady;

        select.addEventListener(
          "change",
          () => {
            if (!isAdmin || !adminReady) {
              return;
            }

            product.statut = select.value;

            markChanged();
          }
        );

        statusCell.appendChild(select);
        row.appendChild(statusCell);

        const actionCell =
          document.createElement("td");

        const removeButton =
          document.createElement("button");

        removeButton.type = "button";
        removeButton.textContent = "Retirer";
        removeButton.disabled = !adminReady;

        removeButton.addEventListener(
          "click",
          () => {
            if (!isAdmin || !adminReady) {
              return;
            }

            if (
              !confirm(
                "Retirer ce produit du tableau de bord ?"
              )
            ) {
              return;
            }

            state.products =
              state.products.filter(
                item => item.id !== product.id
              );

            markChanged();
          }
        );

        actionCell.appendChild(
          removeButton
        );

        row.appendChild(actionCell);
        table.appendChild(row);
      }
    }
  }

  text(
    "count",
    isAdmin ? state.products.length : 0
  );

  text(
    "published",
    isAdmin
      ? allowedProducts(state.products)
          .filter(
            product =>
              product.statut === "Publié"
          ).length
      : 0
  );

  text(
    "sales",
    isAdmin ? state.sales.length : 0
  );

  const revenue = isAdmin
    ? state.sales
        .filter(
          sale => sale.devise === "CHF"
        )
        .reduce(
          (total, sale) =>
            total + sale.montant,
          0
        )
    : 0;

  text(
    "revenue",
    revenue.toFixed(2)
  );

  document.querySelectorAll(
    "#dashboard input, " +
    "#dashboard button, " +
    "#dashboard select"
  ).forEach(element => {
    element.disabled =
      !isAdmin || !adminReady;
  });
}

// =====================================================
// SAUVEGARDE LOCALE
// =====================================================

function saveLocalBackup() {
  if (!isAdmin) {
    return;
  }

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    console.warn(
      "Sauvegarde locale impossible",
      error
    );
  }
}

// =====================================================
// MODIFICATIONS
// =====================================================

function markChanged() {
  if (!isAdmin || !adminReady) {
    return;
  }

  if (!validState(state)) {
    diagnostic(
      "Données invalides ou trop volumineuses.",
      "error"
    );

    return;
  }

  revision++;

  saveLocalBackup();
  renderDashboard();

  clearTimeout(saveTimer);
  clearTimeout(retryTimer);

  saveTimer = setTimeout(
    syncFirestore,
    700
  );
}

// =====================================================
// SYNCHRONISATION FIRESTORE
// =====================================================

async function syncFirestore() {
  if (
    saving ||
    !isAdmin ||
    !adminReady ||
    !adminRef ||
    !currentUser ||
    !firebaseModules
  ) {
    return;
  }

  saving = true;

  const activeSession = sessionId;

  try {
    while (
      savedRevision < revision &&
      activeSession === sessionId
    ) {
      const targetRevision = revision;

      const snapshot = clone(state);

      diagnostic(
        "Synchronisation Firestore..."
      );

      await firebaseModules.setDoc(
        adminRef,
        snapshot
      );

      if (activeSession !== sessionId) {
        return;
      }

      savedRevision = targetRevision;
      retryDelay = 2000;

      diagnostic(
        "Données synchronisées.",
        "success"
      );
    }
  } catch (error) {
    showError(
      error,
      "Synchronisation Firestore"
    );

    if (
      activeSession === sessionId &&
      isAdmin
    ) {
      clearTimeout(retryTimer);

      retryTimer = setTimeout(
        syncFirestore,
        retryDelay
      );

      retryDelay = Math.min(
        retryDelay * 2,
        60000
      );
    }
  } finally {
    saving = false;
  }
}

// =====================================================
// CATALOGUE PUBLIC
// =====================================================

function renderCatalog(products) {
  const storefront = $("storefront");

  if (!storefront) {
    return;
  }

  storefront.replaceChildren();

  const clean = allowedProducts(
    Array.isArray(products) ? products : []
  ).filter(product =>
    product &&
    typeof product.nom === "string" &&
    typeof product.categorie === "string" &&
    typeof product.prix === "number" &&
    Number.isFinite(product.prix)
  );

  for (const product of clean) {
    const card =
      document.createElement("article");

    card.className = "card";

    const title =
      document.createElement("h3");

    title.textContent = product.nom;

    const category =
      document.createElement("p");

    category.textContent =
      product.categorie;

    const price =
      document.createElement("p");

    price.className = "price";

    price.textContent =
      product.prix.toFixed(2) + " CHF";

    const button =
      document.createElement("button");

    button.type = "button";
    button.disabled = true;

    button.textContent =
      "Achat bientôt disponible";

    card.append(
      title,
      category,
      price,
      button
    );

    storefront.appendChild(card);
  }

  text(
    "catalogStatus",
    clean.length
      ? `${clean.length} produit(s) disponible(s).`
      : "Aucun produit publié."
  );
}

// =====================================================
// TELECHARGEMENT
// =====================================================

function downloadFile(
  filename,
  content,
  mimeType
) {
  const blob = new Blob(
    [content],
    { type: mimeType }
  );

  const url =
    URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(
    () => URL.revokeObjectURL(url),
    30000
  );
}

// =====================================================
// CSV
// =====================================================

function parseCSV(source) {
  const clean = source.replace(
    /^\uFEFF/,
    ""
  );

  const firstLine =
    clean.split(/\r?\n/)[0];

  const separator =
    firstLine.includes(";")
      ? ";"
      : ",";

  const rows = [];

  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];

    if (char === '"') {
      if (
        quoted &&
        clean[i + 1] === '"'
      ) {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (
      !quoted &&
      char === separator
    ) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (
        char === "\n" ||
        char === "\r"
      )
    ) {
      if (
        char === "\r" &&
        clean[i + 1] === "\n"
      ) {
        i++;
      }

      row.push(field);
      field = "";

      if (
        row.some(
          value => value.trim()
        )
      ) {
        rows.push(row);
      }

      row = [];
    } else {
      field += char;
    }
  }

  if (quoted) {
    throw new Error(
      "CSV invalide : guillemets non fermés."
    );
  }

  row.push(field);

  if (
    row.some(
      value => value.trim()
    )
  ) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error(
      "CSV vide ou incomplet."
    );
  }

  const columns = rows.shift().map(
    value =>
      value.trim().toLowerCase()
  );

  for (const key of [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ]) {
    if (!columns.includes(key)) {
      throw new Error(
        "Colonne manquante : " + key
      );
    }
  }

  return rows.map(values => {
    if (
      values.length !== columns.length
    ) {
      throw new Error(
        "Nombre de colonnes CSV invalide."
      );
    }

    const sale = {};

    columns.forEach(
      (key, index) => {
        sale[key] =
          values[index].trim();
      }
    );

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

// =====================================================
// TRADUCTIONS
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

function applyLanguage(language) {
  const lang =
    translations[language]
      ? language
      : "fr";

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
  event => {
    applyLanguage(
      event.target.value
    );
  }
);

on(
  "clientLanguage",
  "change",
  event => {
    applyLanguage(
      event.target.value
    );
  }
);

// =====================================================
// AJOUTER UN PRODUIT
// =====================================================

on(
  "addProduct",
  "submit",
  event => {
    event.preventDefault();

    if (!isAdmin || !adminReady) {
      return;
    }

    if (state.products.length >= 500) {
      text(
        "notice",
        "Maximum 500 produits."
      );

      return;
    }

   
