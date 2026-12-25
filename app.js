"use strict";

/* =====================================================
   MONEY AI BUSINESS ULTIMATE
   FICHIER : public/app.js
   ===================================================== */

// FIREBASE

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot
} from
  "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* =====================================================
   CONFIGURATION
   ===================================================== */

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

const $ = id => document.getElementById(id);

const text = (id, value) => {
  const element = $(id);

  if (element) {
    element.textContent = value;
  }
};

const on = (id, event, callback) => {
  const element = $(id);

  if (element) {
    element.addEventListener(event, callback);
  }
};

const errorMessage = error =>
  error?.code || error?.message || String(error);

/* =====================================================
   PRODUITS
   ===================================================== */

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

const defaultProducts = [
  ["Inventaire Maison PRO Mobile V3.2", "Maison", 19.90],
  ["Planning chauffeurs poids lourds", "Transport", 29.90],
  ["Suivi entretien flotte", "Transport", 29.90],
  ["Calculateur coûts de transport", "Transport", 39.90],
  ["Budget familial Excel", "Maison", 14.90],
  ["Planning de tournées", "Transport", 34.90],
  ["Suivi carburant flotte", "Transport", 24.90],
  ["Tableau de suivi factures", "Gestion", 19.90]
].map((product, index) => ({
  id: index + 1,
  nom: product[0],
  categorie: product[1],
  prix: product[2],
  statut: index === 0 ? "Brouillon" : "Idée"
}));

function initialState() {
  return {
    products: structuredClone(defaultProducts),
    sales: []
  };
}

/* =====================================================
   VARIABLES GLOBALES
   ===================================================== */

let auth = null;
let db = null;
let user = null;

let state = initialState();

let admin = false;
let ready = false;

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

/* =====================================================
   VALIDATION
   ===================================================== */

function validState(data) {
  if (!data) return false;

  if (!Array.isArray(data.products)) return false;
  if (!Array.isArray(data.sales)) return false;

  if (data.products.length > 500) return false;
  if (data.sales.length > 10000) return false;

  const productsValid = data.products.every(product =>
    product &&
    Number.isSafeInteger(product.id) &&
    typeof product.nom === "string" &&
    product.nom.length > 0 &&
    product.nom.length <= 100 &&
    typeof product.categorie === "string" &&
    product.categorie.length > 0 &&
    product.categorie.length <= 40 &&
    Number.isFinite(product.prix) &&
    product.prix >= 0 &&
    product.prix <= 100000 &&
    statuses.includes(product.statut)
  );

  const salesValid = data.sales.every(sale =>
    sale &&
    typeof sale.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(sale.date) &&
    typeof sale.commande === "string" &&
    sale.commande.length > 0 &&
    sale.commande.length <= 120 &&
    typeof sale.produit === "string" &&
    sale.produit.length > 0 &&
    sale.produit.length <= 100 &&
    Number.isFinite(sale.montant) &&
    Math.abs(sale.montant) <= 10000000 &&
    ["CHF", "EUR", "USD"].includes(sale.devise)
  );

  return productsValid && salesValid;
}

function validProfile(profile) {
  return !!(
    profile &&
    typeof profile.displayName === "string" &&
    profile.displayName.trim().length > 0 &&
    profile.displayName.length <= 80 &&
    ["fr", "en", "de", "es"].includes(profile.language)
  );
}

/* =====================================================
   GESTION DES ACCÈS
   ===================================================== */

function setAccess(role, allowed) {
  const sectionId =
    role === "admin" ? "dashboard" : "client";

  const navId =
    role === "admin" ? "adminNav" : "clientNav";

  const section = $(sectionId);
  const nav = $(navId);

  if (section) {
    section.classList.toggle("allowed", allowed);
    section.hidden = !allowed;
  }

  if (nav) {
    nav.hidden = !allowed;
  }

  if (!allowed && location.hash === "#" + sectionId) {
    location.hash = "#account";
  }
}

/* =====================================================
   AFFICHAGE ADMINISTRATEUR
   ===================================================== */

function renderDashboard() {
  const table = $("products");

  if (!table) return;

  table.replaceChildren();

  if (admin) {
    state.products.forEach(product => {
      const row = document.createElement("tr");

      const nameCell = document.createElement("td");
      nameCell.textContent = product.nom;

      const categoryCell = document.createElement("td");
      categoryCell.textContent = product.categorie;

      const priceCell = document.createElement("td");
      priceCell.textContent = product.prix.toFixed(2);

      const statusCell = document.createElement("td");
      const select = document.createElement("select");

      statuses.forEach(status => {
        const option = document.createElement("option");

        option.value = status;
        option.textContent = status;

        select.appendChild(option);
      });

      select.value = product.statut;
      select.disabled = !ready;

      select.addEventListener("change", () => {
        if (!admin || !ready) return;

        product.statut = select.value;

        markChanged();
      });

      statusCell.appendChild(select);

      const actionCell = document.createElement("td");
      const removeButton = document.createElement("button");

      removeButton.type = "button";
      removeButton.textContent = "Retirer";
      removeButton.disabled = !ready;

      removeButton.addEventListener("click", () => {
        if (!admin || !ready) return;

        if (!confirm("Retirer ce produit ?")) return;

        state.products = state.products.filter(
          item => item.id !== product.id
        );

        markChanged();
      });

      actionCell.appendChild(removeButton);

      row.append(
        nameCell,
        categoryCell,
        priceCell,
        statusCell,
        actionCell
      );

      table.appendChild(row);
    });
  }

  text(
    "count",
    admin ? state.products.length : 0
  );

  text(
    "published",
    admin
      ? state.products.filter(
          product => product.statut === "Publié"
        ).length
      : 0
  );

  text(
    "sales",
    admin ? state.sales.length : 0
  );

  const revenue = admin
    ? state.sales
        .filter(sale => sale.devise === "CHF")
        .reduce((total, sale) => total + sale.montant, 0)
    : 0;

  text("revenue", revenue.toFixed(2));

  document.querySelectorAll(
    "#dashboard input, #dashboard button, #dashboard select"
  ).forEach(element => {
    element.disabled = !admin || !ready;
  });
}

/* =====================================================
   SAUVEGARDE LOCALE
   ===================================================== */

function saveLocalBackup() {
  if (!admin) return;

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    text(
      "notice",
      "⚠️ Sauvegarde locale indisponible."
    );
  }
}

/* =====================================================
   SYNCHRONISATION FIRESTORE
   ===================================================== */

function markChanged() {
  if (!admin || !ready) return;

  if (!validState(state)) {
    text(
      "cloudStatus",
      "❌ Données invalides. Sauvegarde refusée."
    );
    return;
  }

  revision++;

  saveLocalBackup();
  renderDashboard();

  clearTimeout(saveTimer);

  saveTimer = setTimeout(() => {
    syncFirestore();
  }, 700);
}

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
      const copy = structuredClone(state);

      text(
        "cloudStatus",
        "⏳ Synchronisation Firebase..."
      );

      await setDoc(adminRef, copy);

      if (currentSession !== session) return;

      savedRevision = currentRevision;

      text(
        "cloudStatus",
        "✅ Modifications synchronisées."
      );
    }
  } catch (error) {
    text(
      "cloudStatus",
      "❌ Synchronisation : " + errorMessage(error)
    );
  } finally {
    writing = false;
  }
}

/* =====================================================
   AJOUTER UN PRODUIT
   ===================================================== */

on("addProduct", "submit", event => {
  event.preventDefault();

  if (!admin || !ready) return;

  if (state.products.length >= 500) {
    text("notice", "Maximum 500 produits.");
    return;
  }

  const nom = $("productName").value.trim();

  const categorie =
    $("productCategory").value.trim();

  const prix = Number(
    $("productPrice").value
  );

  if (
    !nom ||
    !categorie ||
    !Number.isFinite(prix) ||
    prix < 0 ||
    prix > 100000
  ) {
    text("notice", "Produit invalide.");
    return;
  }

  const id = Date.now();

  state.products.push({
    id,
    nom,
    categorie,
    prix,
    statut: "Idée"
  });

  markChanged();

  event.target.reset();

  text("notice", "✅ Produit ajouté.");
});

/* =====================================================
   CATALOGUE PUBLIC
   ===================================================== */

function renderCatalog(products) {
  const storefront = $("storefront");

  if (!storefront) return;

  storefront.replaceChildren();

  products.forEach(product => {
    const card = document.createElement("article");
    card.className = "card";

    const title = document.createElement("h3");
    title.textContent = product.nom;

    const category = document.createElement("p");
    category.textContent = product.categorie;

    const price = document.createElement("p");
    price.className = "price";
    price.textContent =
      product.prix.toFixed(2) + " CHF";

    const button = document.createElement("button");

    button.type = "button";
    button.disabled = true;
    button.textContent = "Achat bientôt disponible";

    card.append(
      title,
      category,
      price,
      button
    );

    storefront.appendChild(card);
  });

  text(
    "catalogStatus",
    products.length
      ? "✅ " + products.length + " produit(s) disponible(s)."
      : "ℹ️ Aucun produit publié."
  );
}

/* =====================================================
   PUBLICATION CATALOGUE
   ===================================================== */

on("publishCatalog", "click", async () => {
  if (!admin || !ready || !db) return;

  await syncFirestore();

  if (savedRevision !== revision) {
    text(
      "publishStatus",
      "❌ Modifications non synchronisées."
    );
    return;
  }

  const products = state.products
    .filter(product => product.statut === "Publié")
    .map(product => ({
      nom: product.nom,
      categorie: product.categorie,
      prix: product.prix
    }));

  if (
    !confirm(
      "Publier " + products.length + " produit(s) ?"
    )
  ) {
    return;
  }

  try {
    text(
      "publishStatus",
      "⏳ Publication en cours..."
    );

    await setDoc(
      doc(db, "publicCatalog", "products"),
      { products }
    );

    text(
      "publishStatus",
      "✅ Catalogue publié avec succès."
    );
  } catch (error) {
    text(
      "publishStatus",
      "❌ " + errorMessage(error)
    );
  }
});

/* =====================================================
   TÉLÉCHARGEMENT DE FICHIERS
   ===================================================== */

function downloadFile(filename, content, type) {
  const blob = new Blob(
    [content],
    { type }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

/* =====================================================
   SAUVEGARDE JSON
   ===================================================== */

on("backup", "click", () => {
  if (!admin || !ready) return;

  downloadFile(
    "sauvegarde_ultimate.json",
    JSON.stringify(state, null, 2),
    "application/json"
  );

  text(
    "notice",
    "✅ Sauvegarde JSON préparée."
  );
});

/* =====================================================
   RESTAURATION JSON
   ===================================================== */

on("restore", "change", async event => {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 2000000) {
      throw new Error("Maximum 2 Mo.");
    }

    const content = await file.text();

    const restored = JSON.parse(content);

    if (!validState(restored)) {
      throw new Error("Sauvegarde invalide.");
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
      "✅ Restauration lancée."
    );
  } catch (error) {
    text(
      "notice",
      "❌ " + errorMessage(error)
    );
  }
});

/* =====================================================
   ANALYSE CSV
   ===================================================== */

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
    const character = clean[i];

    if (character === '"') {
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
      character === separator
    ) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (
        character === "\n" ||
        character === "\r"
      )
    ) {
      if (
        character === "\r" &&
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
      field += character;
    }
  }

  if (quoted) {
    throw new Error("CSV invalide.");
  }

  row.push(field);

  if (row.some(value => value.trim())) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw new Error("CSV vide.");
  }

  const columns = rows.shift().map(
    value => value.trim().toLowerCase()
  );

  const requiredColumns = [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ];

  requiredColumns.forEach(column => {
    if (!columns.includes(column)) {
      throw new Error(
        "Colonne manquante : " + column
      );
    }
  });

  return rows.map(values => {
    if (values.length !== columns.length) {
      throw new Error(
        "Nombre de colonnes CSV invalide."
      );
    }

    const sale = {};

    columns.forEach((column, index) => {
      sale[column] = values[index].trim();
    });

    sale.montant = Number(
      sale.montant.replace(",", ".")
    );

    return {
      date: sale.date,
      produit: sale.produit,
      montant: sale.montant,
      devise: sale.devise,
      commande: sale.commande
    };
  });
}

/* =====================================================
   IMPORT CSV
   ===================================================== */

on("csvFile", "change", async event => {
  const file = event.target.files?.[0];

  event.target.value = "";

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 2000000) {
      throw new Error("Maximum 2 Mo.");
    }

    const imported = parseCSV(
      await file.text()
    );

    const existing = new Set(
      state.sales.map(sale => sale.commande)
    );

    const originalSales = structuredClone(
      state.sales
    );

    let importedCount = 0;

    for (const sale of imported) {
      if (!existing.has(sale.commande)) {
        state.sales.push(sale);

        existing.add(sale.commande);

        importedCount++;
      }
    }

    if (!validState(state)) {
      state.sales = originalSales;

      throw new Error(
        "CSV invalide ou limite dépassée."
      );
    }

    markChanged();

    text(
      "notice",
      "✅ " + importedCount + " vente(s) importée(s)."
    );
  } catch (error) {
    text(
      "notice",
      "❌ " + errorMessage(error)
    );
  }
});

/* =====================================================
   EXPORT CSV
   ===================================================== */

on("exportCSV", "click", () => {
  if (!admin || !ready) return;

  const quote = value =>
    '"' + String(value).replace(/"/g, '""') + '"';

  const rows = [
    [
      "date",
      "produit",
      "montant",
      "devise",
      "commande"
    ],

    ...state.sales.map(sale => [
      sale.date,
      sale.produit,
      sale.montant,
      sale.devise,
      sale.commande
    ])
  ];

  const csv =
    "\uFEFF" +
    rows.map(
      row => row.map(quote).join(";")
    ).join("\r\n");

  downloadFile(
    "ventes_ultimate.csv",
    csv,
    "text/csv;charset=utf-8"
  );
});

/* =====================================================
   PROFIL CLIENT
   ===================================================== */

on("clientProfileForm", "submit", async event => {
  event.preventDefault();

  if (!user || !clientRef) return;

  const currentSession = session;

  const profile = {
    displayName: $("clientName").value.trim(),
    language: $("clientLanguage").value
  };

  if (!validProfile(profile)) {
    text(
      "clientStatus",
      "❌ Profil invalide."
    );
    return;
  }

  try {
    text(
      "clientStatus",
      "⏳ Enregistrement du profil..."
    );

    await setDoc(clientRef, profile);

    if (currentSession === session) {
      text(
        "clientStatus",
        "✅ Profil enregistré et synchronisé."
      );
    }
  } catch (error) {
    text(
      "clientStatus",
      "❌ " + errorMessage(error)
    );
  }
});

/* =====================================================
   LANGUES
   ===================================================== */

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

on("language", "change", event => {
  const language = event.target.value;

  const translation = translations[language];

  if (!translation) return;

  text("subtitle", translation[0]);
  text("heroTitle", translation[1]);

  document.documentElement.lang = language;
});

/* =====================================================
   INITIALISATION FIREBASE
   ===================================================== */

async function startFirebase() {
  try {
    text(
      "cloudStatus",
      "⏳ Connexion Firebase..."
    );

    const app = initializeApp(firebaseConfig);

    auth = getAuth(app);
    db = getFirestore(app);

    $("login").disabled = false;
    $("register").disabled = false;

    text(
      "cloudStatus",
      "✅ Firebase initialisé."
    );

    /* CATALOGUE PUBLIC */

    catalogUnsubscribe = onSnapshot(
      doc(db, "publicCatalog", "products"),

      snapshot => {
        if (!snapshot.exists()) {
          renderCatalog([]);
          return;
        }

        const data = snapshot.data();

        if (
          !Array.isArray(data.products) ||
          data.products.length > 500 ||
          !data.products.every(product =>
            product &&
            typeof product.nom === "string" &&
            product.nom.length <= 100 &&
            typeof product.categorie === "string" &&
            product.categorie.length <= 40 &&
            Number.isFinite(product.prix) &&
            product.prix >= 0 &&
            product.prix <= 100000
          )
        ) {
          text(
            "catalogStatus",
            "❌ Catalogue invalide."
          );
          return;
        }

        renderCatalog(data.products);
      },

      error => {
        text(
          "catalogStatus",
          "❌ " + errorMessage(error)
        );
      }
    );

    /* CONNEXION */

    on("loginForm", "submit", async event => {
      event.preventDefault();

      try {
        await signInWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value = "";

        text(
          "authNotice",
          "✅ Connexion réussie."
        );
      } catch (error) {
        text(
          "authNotice",
          "❌ " + errorMessage(error)
        );
      }
    });

    /* INSCRIPTION */

    on("register", "click", async () => {
      try {
        await createUserWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value = "";

        text(
          "authNotice",
          "✅ Compte créé."
        );
      } catch (error) {
        text(
          "authNotice",
          "❌ " + errorMessage(error)
        );
      }
    });

    /* DÉCONNEXION */

    on("logout", "click", async () => {
      if (
        admin &&
        savedRevision !== revision
      ) {
        await syncFirestore();

        if (savedRevision !== revision) {
          text(
            "authNotice",
            "❌ Modifications non sauvegardées."
          );
          return;
        }
      }

      try {
        await signOut(auth);
      } catch (error) {
        text(
          "authNotice",
          "❌ " + errorMessage(error)
        );
      }
    });

    /* SURVEILLANCE DES CONNEXIONS */

    onAuthStateChanged(
      auth,
      async connectedUser => {
        const currentSession = ++session;

        clearTimeout(saveTimer);

        if (adminUnsubscribe) {
          adminUnsubscribe();
          adminUnsubscribe = null;
        }

        if (clientUnsubscribe) {
          clientUnsubscribe();
          clientUnsubscribe = null;
        }

        user = connectedUser;

        admin = false;
        ready = false;

        adminRef = null;
        clientRef = null;

        state = initialState();

        revision = 0;
        savedRevision = 0;

        setAccess("admin", false);
        setAccess("client", false);

        renderDashboard();

        $("logout").disabled = !user;

        if (!user) {
          text(
            "cloudStatus",
            "✅ Firebase prêt. Non connecté."
          );

          text(
            "roleStatus",
            "👤 Non connecté"
          );

          return;
        }

        $("email").value = user.email || "";

        /* ADMINISTRATEUR */

        if (user.uid === ADMIN_UID) {
          text(
            "roleStatus",
            "👑 Administrateur reconnu"
          );

          text(
            "cloudStatus",
            "⏳ Chargement administrateur..."
          );

          try {
            const reference = doc(
              db,
              "users",
              user.uid,
              "private",
              "dashboard"
            );

            const snapshot = await getDoc(reference);

            if (currentSession !== session) return;

            if (
              snapshot.exists() &&
              !validState(snapshot.data())
            ) {
              throw new Error(
                "Données Firestore invalides."
              );
            }

            state = snapshot.exists()
              ? snapshot.data()
              : initialState();

            adminRef = reference;

            admin = true;
            ready = true;

            setAccess("admin", true);

            renderDashboard();

            text(
              "cloudStatus",
              snapshot.exists()
                ? "✅ Tableau de bord synchronisé."
                : "✅ Premier démarrage. Tableau de bord prêt."
            );

            adminUnsubscribe = onSnapshot(
              reference,

              snapshot => {
                if (
                  currentSession !== session ||
                  !snapshot.exists() ||
                  snapshot.metadata.hasPendingWrites ||
                  writing ||
                  savedRevision !== revision
                ) {
                  return;
                }

                if (validState(snapshot.data())) {
                  state = snapshot.data();

                  saveLocalBackup();
                  renderDashboard();
                }
              },

              error => {
                text(
                  "cloudStatus",
                  "❌ " + errorMessage(error)
                );
              }
            );
          } catch (error) {
            admin = false;
            ready = false;

            setAccess("admin", false);

            text(
              "cloudStatus",
              "❌ " + errorMessage(error)
            );
          }

          return;
        }

        /* ESPACE CLIENT */

        text(
          "roleStatus",
          "👤 Compte client"
        );

        text(
          "cloudStatus",
          "✅ Connecté : " + user.email
        );

        try {
          const reference = doc(
            db,
            "clients",
            user.uid,
            "profile",
            "info"
          );

          const snapshot = await getDoc(reference);

          if (currentSession !== session) return;

          clientRef = reference;

          function showProfile(snapshot) {
            if (!snapshot.exists()) {
              text(
                "clientStatus",
                "✅ Complétez votre profil."
              );
              return;
            }

            const profile = snapshot.data();

            if (!validProfile(profile)) {
              text(
                "clientStatus",
                "❌ Profil invalide."
              );
              return;
            }

            $("clientName").value =
              profile.displayName;

            $("clientLanguage").value =
              profile.language;

            text(
              "clientStatus",
              "✅ Profil synchronisé."
            );
          }

          showProfile(snapshot);

          setAccess("client", true);

          clientUnsubscribe = onSnapshot(
            reference,

            snapshot => {
              if (
                currentSession === session &&
                !snapshot.metadata.hasPendingWrites
              ) {
                showProfile(snapshot);
              }
            },

            error => {
              text(
                "clientStatus",
                "❌ " + errorMessage(error)
              );
            }
          );
        } catch (error) {
          setAccess("client", false);

          text(
            "clientStatus",
            "❌ " + errorMessage(error)
          );
        }
      }
    );
  } catch (error) {
    text(
      "cloudStatus",
      "❌ Firebase : " + errorMessage(error)
    );
  }
}

/* =====================================================
   GESTION DES ERREURS
   ===================================================== */

window.addEventListener("error", event => {
  text(
    "cloudStatus",
    "❌ JavaScript : " + event.message
  );
});

window.addEventListener(
  "unhandledrejection",
  event => {
    text(
      "cloudStatus",
      "❌ " + errorMessage(event.reason)
    );
  }
);

/* =====================================================
   DÉMARRAGE DE L'APPLICATION
   ===================================================== */

renderDashboard();

setAccess("admin", false);
setAccess("client", false);

startFirebase();
