"use strict";

// MONEY AI BUSINESS ULTIMATE - public/app.js
// Aucun achat, aucune vente et aucune publication automatiques.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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

const STORAGE_KEY = "mai_ultimate_v2";

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

const excludedCategory = "transport";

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
  if ($(id)) {
    $(id).addEventListener(event, fn);
  }
};

const errorMessage = e =>
  e?.code || e?.message || String(e);

const clone = value => structuredClone(value);

const isTransport = p =>
  String(p?.categorie || "")
    .trim()
    .toLowerCase() === excludedCategory;

const allowedProducts = items =>
  items.filter(p => !isTransport(p));

// =====================================================
// PRODUITS INITIAUX
// =====================================================

const defaultProducts = [
  ["Inventaire Maison PRO Mobile V3.2", "Maison", 19.90],
  ["Budget familial Excel", "Maison", 14.90],
  ["Tableau de suivi factures", "Gestion", 19.90]
].map((p, i) => ({
  id: i + 1,
  nom: p[0],
  categorie: p[1],
  prix: p[2],
  statut: i === 0 ? "Brouillon" : "Idée"
}));

const initialState = () => ({
  products: clone(defaultProducts),
  sales: []
});

// =====================================================
// VARIABLES
// =====================================================

let auth;
let db;

let user = null;
let admin = false;
let ready = false;

let state = initialState();

let adminRef = null;
let clientRef = null;

let adminUnsubscribe = null;
let clientUnsubscribe = null;
let catalogUnsubscribe = null;

let session = 0;
let revision = 0;
let savedRevision = 0;

let writing = false;
let saveTimer = null;
let retryTimer = null;
let retryDelay = 2000;

// =====================================================
// VALIDATION DES DATES
// =====================================================

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [y, m, d] = value.split("-").map(Number);

  const date = new Date(Date.UTC(y, m - 1, d));

  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

// =====================================================
// VALIDATION DES DONNEES
// =====================================================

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

  const productsOK = data.products.every(p => {
    if (
      !p ||
      !Number.isSafeInteger(p.id) ||
      ids.has(p.id) ||
      typeof p.nom !== "string" ||
      !p.nom.trim() ||
      p.nom.length > 100 ||
      typeof p.categorie !== "string" ||
      !p.categorie.trim() ||
      p.categorie.length > 40 ||
      typeof p.prix !== "number" ||
      !Number.isFinite(p.prix) ||
      p.prix < 0 ||
      p.prix > 100000 ||
      !statuses.includes(p.statut)
    ) {
      return false;
    }

    ids.add(p.id);

    return true;
  });

  const salesOK = data.sales.every(s =>
    s &&
    typeof s.date === "string" &&
    validDate(s.date) &&
    typeof s.commande === "string" &&
    s.commande.length > 0 &&
    s.commande.length <= 120 &&
    typeof s.produit === "string" &&
    s.produit.length > 0 &&
    s.produit.length <= 100 &&
    typeof s.montant === "number" &&
    Number.isFinite(s.montant) &&
    Math.abs(s.montant) <= 10000000 &&
    ["CHF", "EUR", "USD"].includes(s.devise)
  );

  return (
    productsOK &&
    salesOK &&
    new TextEncoder()
      .encode(JSON.stringify(data)).length < 900000
  );
}

// =====================================================
// VALIDATION PROFIL
// =====================================================

function validProfile(p) {
  return (
    p &&
    typeof p.displayName === "string" &&
    p.displayName.trim().length > 0 &&
    p.displayName.length <= 80 &&
    ["fr", "en", "de", "es"].includes(p.language)
  );
}

// =====================================================
// GESTION DES ACCES
// =====================================================

function setAccess(role, allowed) {
  const sectionId =
    role === "admin" ? "dashboard" : "client";

  const navId =
    role === "admin" ? "adminNav" : "clientNav";

  if ($(sectionId)) {
    $(sectionId).hidden = !allowed;

    $(sectionId).classList.toggle(
      "allowed",
      allowed
    );
  }

  if ($(navId)) {
    $(navId).hidden = !allowed;
  }

  if (
    !allowed &&
    location.hash === "#" + sectionId
  ) {
    location.hash = "#account";
  }
}

// =====================================================
// TABLEAU DE BORD
// =====================================================

function renderDashboard() {
  const table = $("products");

  if (table) {
    table.replaceChildren();

    if (admin) {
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

        const statusCell =
          document.createElement("td");

        const select =
          document.createElement("select");

        for (const status of statuses) {
          const opt =
            document.createElement("option");

          opt.value = status;
          opt.textContent = status;

          select.appendChild(opt);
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

        const actionCell =
          document.createElement("td");

        const remove =
          document.createElement("button");

        remove.type = "button";
        remove.textContent = "Retirer";
        remove.disabled = !ready;

        remove.addEventListener("click", () => {
          if (
            !admin ||
            !ready ||
            !confirm("Retirer ce produit ?")
          ) {
            return;
          }

          state.products = state.products.filter(
            p => p.id !== product.id
          );

          markChanged();
        });

        actionCell.appendChild(remove);
        row.appendChild(actionCell);

        table.appendChild(row);
      }
    }
  }

  text(
    "count",
    admin ? state.products.length : 0
  );

  text(
    "published",
    admin
      ? allowedProducts(state.products)
          .filter(p => p.statut === "Publié").length
      : 0
  );

  text(
    "sales",
    admin ? state.sales.length : 0
  );

  const revenue = admin
    ? state.sales
        .filter(s => s.devise === "CHF")
        .reduce(
          (sum, s) => sum + s.montant,
          0
        )
    : 0;

  text("revenue", revenue.toFixed(2));

  document.querySelectorAll(
    "#dashboard input, #dashboard button, #dashboard select"
  ).forEach(el => {
    el.disabled = !admin || !ready;
  });
}

// =====================================================
// SAUVEGARDE LOCALE
// =====================================================

function saveLocalBackup() {
  if (!admin) return;

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    text(
      "notice",
      "Sauvegarde locale indisponible."
    );
  }
}

// =====================================================
// MODIFICATIONS
// =====================================================

function markChanged() {
  if (!admin || !ready) return;

  if (!validState(state)) {
    text(
      "cloudStatus",
      "Données invalides ou document trop volumineux."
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
    writing ||
    !admin ||
    !ready ||
    !adminRef ||
    !user
  ) {
    return;
  }

  writing = true;

  const currentSession = session;

  try {
    while (
      savedRevision < revision &&
      currentSession === session
    ) {
      const currentRevision = revision;

      const snapshot = clone(state);

      text(
        "cloudStatus",
        "Synchronisation Firebase..."
      );

      await setDoc(adminRef, snapshot);

      if (currentSession !== session) {
        return;
      }

      savedRevision = currentRevision;
      retryDelay = 2000;

      text(
        "cloudStatus",
        "Modifications synchronisées."
      );
    }
  } catch (e) {
    text(
      "cloudStatus",
      "Échec de synchronisation : " +
        errorMessage(e)
    );

    if (
      currentSession === session &&
      admin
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
    writing = false;
  }
}

// =====================================================
// CATALOGUE PUBLIC
// =====================================================

function renderCatalog(products) {
  const storefront = $("storefront");

  if (!storefront) return;

  storefront.replaceChildren();

  const clean = allowedProducts(products)
    .filter(p =>
      p &&
      typeof p.nom === "string" &&
      typeof p.categorie === "string" &&
      typeof p.prix === "number" &&
      Number.isFinite(p.prix)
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

    category.textContent = product.categorie;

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

function downloadFile(filename, content, type) {
  const url = URL.createObjectURL(
    new Blob([content], { type })
  );

  const a = document.createElement("a");

  a.href = url;
  a.download = filename;

  document.body.appendChild(a);

  a.click();
  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

// =====================================================
// IMPORT CSV
// =====================================================

function parseCSV(source) {
  const clean = source.replace(/^\uFEFF/, "");

  const firstLine = clean.split(/\r?\n/)[0];

  const separator = firstLine.includes(";")
    ? ";"
    : ",";

  const rows = [];

  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];

    if (c === '"') {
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
      c === separator
    ) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (c === "\n" || c === "\r")
    ) {
      if (
        c === "\r" &&
        clean[i + 1] === "\n"
      ) {
        i++;
      }

      row.push(field);
      field = "";

      if (row.some(v => v.trim())) {
        rows.push(row);
      }

      row = [];
    } else {
      field += c;
    }
  }

  if (quoted) {
    throw new Error(
      "CSV invalide : guillemets non fermés."
    );
  }

  row.push(field);

  if (row.some(v => v.trim())) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("CSV vide.");
  }

  const columns = rows.shift().map(
    v => v.trim().toLowerCase()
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
    if (values.length !== columns.length) {
      throw new Error(
        "Nombre de colonnes CSV invalide."
      );
    }

    const s = {};

    columns.forEach((key, i) => {
      s[key] = values[i].trim();
    });

    return {
      date: s.date,
      produit: s.produit,
      montant: Number(
        s.montant.replace(",", ".")
      ),
      devise: s.devise,
      commande: s.commande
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
  const lang = translations[language]
    ? language
    : "fr";

  document.documentElement.lang = lang;

  text(
    "heroTitle",
    translations[lang][0]
  );

  text(
    "heroSubtitle",
    translations[lang][1]
  );
}

on("language", "change", e => {
  applyLanguage(e.target.value);
});

on("clientLanguage", "change", e => {
  applyLanguage(e.target.value);
});

// =====================================================
// AJOUTER UN PRODUIT
// =====================================================

on("addProduct", "submit", event => {
  event.preventDefault();

  if (!admin || !ready) return;

  if (state.products.length >= 500) {
    text(
      "notice",
      "Maximum 500 produits."
    );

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
    !nom ||
    nom.length > 100 ||
    !categorie ||
    categorie.length > 40 ||
    categorie.toLowerCase() === excludedCategory ||
    !Number.isFinite(prix) ||
    prix < 0 ||
    prix > 100000
  ) {
    text(
      "notice",
      "Produit invalide ou transport exclu."
    );

    return;
  }

  const id = Math.max(
    Date.now(),
    ...state.products.map(p => p.id + 1),
    1
  );

  state.products.push({
    id,
    nom,
    categorie,
    prix,
    statut: "Idée"
  });

  markChanged();

  event.target.reset();

  text(
    "notice",
    "Produit ajouté."
  );
});

// =====================================================
// PUBLICATION DU CATALOGUE
// =====================================================

on("publishCatalog", "click", async () => {
  if (!admin || !ready || !db) return;

  await syncFirestore();

  if (savedRevision !== revision) {
    text(
      "publishStatus",
      "Modifications non synchronisées."
    );

    return;
  }

  const products = allowedProducts(
    state.products
  )
    .filter(p => p.statut === "Publié")
    .map(p => ({
      nom: p.nom,
      categorie: p.categorie,
      prix: p.prix
    }));

  if (
    !confirm(
      `Publier ${products.length} produit(s) ?`
    )
  ) {
    return;
  }

  try {
    text(
      "publishStatus",
      "Publication en cours..."
    );

    await setDoc(
      doc(db, "publicCatalog", "products"),
      { products }
    );

    text(
      "publishStatus",
      "Catalogue publié."
    );
  } catch (e) {
    text(
      "publishStatus",
      "Erreur : " + errorMessage(e)
    );
  }
});

// =====================================================
// SAUVEGARDE JSON
// =====================================================

on("backup", "click", () => {
  if (!admin || !ready) return;

  downloadFile(
    "sauvegarde_ultimate.json",
    JSON.stringify(state, null, 2),
    "application/json"
  );

  text(
    "notice",
    "Sauvegarde JSON préparée."
  );
});

// =====================================================
// RESTAURATION JSON
// =====================================================

on("restore", "change", async event => {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 900000) {
      throw new Error(
        "Fichier trop volumineux."
      );
    }

    const restored = JSON.parse(
      await file.text()
    );

    if (!validState(restored)) {
      throw new Error(
        "Sauvegarde invalide."
      );
    }

    if (
      !confirm(
        "Remplacer les données actuelles ?"
      )
    ) {
      return;
    }

    state = restored;

    markChanged();

    text(
      "notice",
      "Restauration en cours de synchronisation."
    );
  } catch (e) {
    text(
      "notice",
      "Erreur : " + errorMessage(e)
    );
  }
});

// =====================================================
// IMPORTATION DES VENTES
// =====================================================

on("csvFile", "change", async event => {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 900000) {
      throw new Error(
        "CSV trop volumineux."
      );
    }

    const imported = parseCSV(
      await file.text()
    );

    const existing = new Set(
      state.sales.map(s => s.commande)
    );

    const next = clone(state);

    let count = 0;

    for (const sale of imported) {
      if (!existing.has(sale.commande)) {
        next.sales.push(sale);

        existing.add(sale.commande);

        count++;
      }
    }

    if (!validState(next)) {
      throw new Error(
        "CSV invalide ou limite dépassée."
      );
    }

    state = next;

    if (count) {
      markChanged();
    }

    text(
      "notice",
      `${count} vente(s) importée(s)
