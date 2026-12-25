"use strict";

// MONEY AI BUSINESS ULTIMATE
// VERSION CORRIGÉE

const $ = id => document.getElementById(id);

const ADMIN_UID = "YZrWR0H2xLcgccyQ4nOiqBjmPFg1";
const KEY = "mai_ultimate_v1";

const firebaseConfig = {
  apiKey: "AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",
  authDomain: "money-ai-business.firebaseapp.com",
  projectId: "money-ai-business",
  storageBucket: "money-ai-business.firebasestorage.app",
  messagingSenderId: "1041347682051",
  appId: "1:1041347682051:web:13e84c51af596f02bb1336"
};

const statuses = [
  "Idée",
  "Brouillon",
  "À vérifier",
  "Approuvé",
  "Publié"
];

const defaults = [
  ["Inventaire Maison PRO Mobile V3.2", "Maison", 19.90],
  ["Planning chauffeurs poids lourds", "Transport", 29.90],
  ["Suivi entretien flotte", "Transport", 29.90],
  ["Calculateur coûts de transport", "Transport", 39.90],
  ["Budget familial Excel", "Maison", 14.90],
  ["Planning de tournées", "Transport", 34.90],
  ["Suivi carburant flotte", "Transport", 24.90],
  ["Tableau de suivi factures", "Gestion", 19.90]
].map((p, i) => ({
  id: i + 1,
  nom: p[0],
  categorie: p[1],
  prix: p[2],
  statut: i === 0 ? "Brouillon" : "Idée"
}));

let state = {
  products: defaults,
  sales: []
};

let firebase = null;
let auth = null;
let db = null;
let currentUser = null;

let admin = false;
let ready = false;

let adminRef = null;
let clientRef = null;

let adminListener = null;
let clientListener = null;
let publicListener = null;

let saveTimer = null;
let session = 0;
let revision = 0;
let writing = false;
let dirty = false;

// OUTILS

function text(id, value) {
  const element = $(id);

  if (element) {
    element.textContent = value;
  }
}

function status(message) {
  text("cloudStatus", message);
}

function clientStatus(message) {
  text("clientStatus", message);
}

function errorText(error) {
  return error?.code ||
    error?.message ||
    String(error);
}

function showError(error) {
  status("❌ Firebase : " + errorText(error));
}

function on(id, event, callback) {
  const element = $(id);

  if (element) {
    element.addEventListener(event, callback);
  }
}

function valid(data) {
  return !!(
    data &&
    Array.isArray(data.products) &&
    Array.isArray(data.sales) &&
    data.products.length <= 5000 &&
    data.sales.length <= 100000 &&
    data.products.every(p =>
      p &&
      typeof p.nom === "string" &&
      typeof p.categorie === "string" &&
      Number.isFinite(p.prix) &&
      p.prix >= 0 &&
      p.prix <= 100000 &&
      statuses.includes(p.statut)
    ) &&
    data.sales.every(s =>
      s &&
      typeof s.commande === "string" &&
      typeof s.produit === "string" &&
      Number.isFinite(s.montant) &&
      ["CHF", "EUR", "USD"].includes(s.devise)
    )
  );
}

function validProfile(profile) {
  return !!(
    profile &&
    typeof profile.displayName === "string" &&
    profile.displayName.length <= 80 &&
    ["fr", "en", "de", "es"].includes(
      profile.language
    )
  );
}

function esc(value) {
  return String(value).replace(
    /[&<>"']/g,
    c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]
  );
}

// ADMINISTRATION

function setAdmin(value) {
  admin = Boolean(value);

  const nav = $("adminNav");
  const dashboard = $("dashboard");

  if (nav) {
    nav.hidden = !admin;
  }

  if (dashboard) {
    dashboard.classList.toggle(
      "admin-allowed",
      admin
    );
  }

  text(
    "roleStatus",
    admin
      ? "👑 Administrateur reconnu"
      : "👤 Accès administrateur non autorisé"
  );

  if (!admin && location.hash === "#dashboard") {
    location.hash = "#account";
  }

  render();
}

// ESPACE CLIENT

function setClient(value) {
  const allowed = Boolean(value);

  const nav = $("clientNav");
  const section = $("client");

  if (nav) {
    nav.hidden = !allowed;
  }

  if (section) {
    section.hidden = !allowed;

    section.classList.toggle(
      "client-allowed",
      allowed
    );
  }

  if (!allowed && location.hash === "#client") {
    location.hash = "#account";
  }
}

function resetClient() {
  clientRef = null;

  if (clientListener) {
    clientListener();
    clientListener = null;
  }

  if ($("clientName")) {
    $("clientName").value = "";
  }

  if ($("clientLanguage")) {
    $("clientLanguage").value = "fr";
  }

  setClient(false);
}

function showProfile(profile) {
  if (!validProfile(profile)) {
    clientStatus("❌ Profil invalide.");
    return;
  }

  if ($("clientName")) {
    $("clientName").value = profile.displayName;
  }

  if ($("clientLanguage")) {
    $("clientLanguage").value = profile.language;
  }

  clientStatus("✅ Profil synchronisé.");
}

// AFFICHAGE ADMINISTRATEUR

function render() {
  const body = $("products");

  if (body) {
    body.replaceChildren();

    if (admin) {
      state.products.forEach(p => {
        const row = document.createElement("tr");

        row.innerHTML = `
          <td>${esc(p.nom)}</td>
          <td>${esc(p.categorie)}</td>
          <td>${Number(p.prix).toFixed(2)}</td>
          <td><select></select></td>
          <td>
            <button type="button">Retirer</button>
          </td>
        `;

        const select = row.querySelector("select");

        statuses.forEach(s => {
          const option = document.createElement("option");

          option.value = s;
          option.textContent = s;
          option.selected = p.statut === s;

          select.appendChild(option);
        });

        select.disabled = !ready;

        select.onchange = () => {
          if (!admin || !ready) return;

          p.statut = select.value;

          save();
          render();
        };

        const remove = row.querySelector("button");

        remove.disabled = !ready;

        remove.onclick = () => {
          if (!admin || !ready) return;

          if (!confirm("Retirer ce produit ?")) {
            return;
          }

          state.products = state.products.filter(
            x => x !== p
          );

          save();
          render();
        };

        body.appendChild(row);
      });
    }
  }

  text(
    "count",
    admin ? state.products.length : 0
  );

  text(
    "published",
    admin
      ? state.products.filter(
          p => p.statut === "Publié"
        ).length
      : 0
  );

  text(
    "sales",
    admin ? state.sales.length : 0
  );

  text(
    "revenue",
    admin
      ? state.sales
          .filter(s => s.devise === "CHF")
          .reduce((a, s) => a + s.montant, 0)
          .toFixed(2)
      : "0.00"
  );

  document.querySelectorAll(
    "#dashboard input, #dashboard button, #dashboard select"
  ).forEach(element => {
    element.disabled = !admin || !ready;
  });
}

// SAUVEGARDE

function persist() {
  if (!admin) return;

  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    text("notice", "Stockage local indisponible.");
  }
}

function save() {
  if (!admin || !ready) return;

  revision++;
  dirty = true;

  persist();

  clearTimeout(saveTimer);

  saveTimer = setTimeout(flush, 900);
}

async function flush() {
  if (
    !admin ||
    !ready ||
    !adminRef ||
    !currentUser ||
    writing ||
    !firebase
  ) {
    return;
  }

  const activeSession = session;

  writing = true;

  try {
    while (dirty && activeSession === session) {
      dirty = false;

      const currentRevision = revision;

      const copy = JSON.parse(
        JSON.stringify(state)
      );

      status("⏳ Enregistrement Firestore...");

      await firebase.setDoc(
        adminRef,
        copy
      );

      if (activeSession !== session) return;

      if (currentRevision === revision) {
        status("✅ Modifications synchronisées");
      }
    }
  } catch (error) {
    dirty = true;
    showError(error);
  } finally {
    writing = false;
  }
}

// AJOUTER UN PRODUIT

on("addProduct", "submit", event => {
  event.preventDefault();

  if (!admin || !ready) return;

  const nom = $("productName").value.trim();
  const categorie = $("productCategory").value.trim();
  const prix = Number($("productPrice").value);

  if (
    !nom ||
    !categorie ||
    !Number.isFinite(prix) ||
    prix < 0 ||
    prix > 100000
  ) {
    return;
  }

  state.products.push({
    id: Date.now(),
    nom,
    categorie,
    prix,
    statut: "Idée"
  });

  save();
  render();

  event.target.reset();
});

// CATALOGUE PUBLIC

function renderCatalog(products) {
  const store = $("storefront");

  if (!store) return;

  store.replaceChildren();

  products.forEach(p => {
    const card = document.createElement("article");
    card.className = "card";

    const title = document.createElement("h3");
    title.textContent = p.nom;

    const category = document.createElement("p");
    category.textContent = p.categorie;

    const price = document.createElement("p");
    price.className = "price";
    price.textContent =
      Number(p.prix).toFixed(2) + " CHF";

    const button = document.createElement("button");
    button.disabled = true;
    button.textContent = "Achat bientôt disponible";

    card.append(title, category, price, button);

    store.appendChild(card);
  });

  text(
    "catalogStatus",
    products.length
      ? "✅ " + products.length + " produit(s) disponible(s)."
      : "ℹ️ Aucun produit publié pour le moment."
  );
}

on("publishCatalog", "click", async () => {
  if (!admin || !ready || !firebase) return;

  const products = state.products
    .filter(p => p.statut === "Publié")
    .map(p => ({
      nom: p.nom,
      categorie: p.categorie,
      prix: p.prix
    }));

  if (products.length > 500) {
    text("publishStatus", "Maximum 500 produits.");
    return;
  }

  if (!confirm(
    "Publier " + products.length + " produit(s) ?"
  )) {
    return;
  }

  try {
    text("publishStatus", "⏳ Publication...");

    await firebase.setDoc(
      firebase.doc(
        db,
        "publicCatalog",
        "products"
      ),
      { products }
    );

    text("publishStatus", "✅ Catalogue publié.");
  } catch (error) {
    text(
      "publishStatus",
      "❌ " + errorText(error)
    );
  }
});

// PROFIL CLIENT

on("clientProfileForm", "submit", async event => {
  event.preventDefault();

  if (!currentUser || !clientRef || !firebase) {
    return;
  }

  const activeSession = session;

  const profile = {
    displayName: $("clientName").value.trim(),
    language: $("clientLanguage").value
  };

  if (
    !profile.displayName ||
    !validProfile(profile)
  ) {
    clientStatus("❌ Profil invalide.");
    return;
  }

  try {
    clientStatus("⏳ Enregistrement...");

    await firebase.setDoc(
      clientRef,
      profile
    );

    if (activeSession !== session) return;

    clientStatus("✅ Profil enregistré et synchronisé.");
  } catch (error) {
    clientStatus("❌ " + errorText(error));
  }
});

// TELECHARGEMENT

function download(name, content, type) {
  const blob = new Blob([content], { type });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = name;

  document.body.appendChild(link);

  link.click();
  link.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}

// SAUVEGARDE JSON

on("backup", "click", () => {
  if (!admin || !ready) return;

  download(
    "sauvegarde_ultimate.json",
    JSON.stringify(state, null, 2),
    "application/json"
  );
});

// RESTAURATION JSON

on("restore", "change", async event => {
  const file = event.target.files[0];

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 2000000) {
      throw Error("Maximum 2 Mo");
    }

    const data = JSON.parse(
      await file.text()
    );

    if (!valid(data)) {
      throw Error("Sauvegarde invalide");
    }

    if (!confirm(
      "Remplacer les données actuelles ?"
    )) {
      return;
    }

    state = data;

    save();
    render();

    text("notice", "Sauvegarde restaurée.");
  } catch (error) {
    text("notice", error.message);
  } finally {
    event.target.value = "";
  }
});

// LECTURE CSV

function parseCSV(textValue) {
  const clean = textValue.replace(/^\uFEFF/, "");

  const first = clean.split(/\r?\n/)[0];

  const delimiter = first.includes(";")
    ? ";"
    : ",";

  const rows = [];

  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];

    if (c === '"') {
      if (quoted && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && c === delimiter) {
      row.push(field);
      field = "";
    } else if (
      !quoted &&
      (c === "\n" || c === "\r")
    ) {
      if (c === "\r" && clean[i + 1] === "\n") {
        i++;
      }

      row.push(field);
      field = "";

      if (row.some(x => x.trim())) {
        rows.push(row);
      }

      row = [];
    } else {
      field += c;
    }
  }

  if (quoted) {
    throw Error("CSV invalide");
  }

  row.push(field);

  if (row.some(x => x.trim())) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw Error("CSV vide");
  }

  const columns = rows.shift().map(
    x => x.trim().toLowerCase()
  );

  for (const column of [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ]) {
    if (!columns.includes(column)) {
      throw Error("Colonne manquante : " + column);
    }
  }

  return rows.map(values => {
    const sale = {};

    columns.forEach((column, i) => {
      sale[column] = (values[i] || "").trim();
    });

    sale.montant = Number(
      sale.montant.replace(",", ".")
    );

    return sale;
  }).filter(sale =>
    Number.isFinite(sale.montant) &&
    Math.abs(sale.montant) <= 10000000 &&
    sale.commande &&
    sale.produit &&
    /^\d{4}-\d{2}-\d{2}$/.test(sale.date) &&
    ["CHF", "EUR", "USD"].includes(sale.devise)
  );
}

// IMPORT CSV

on("csvFile", "change", async event => {
  const file = event.target.files[0];

  if (!admin || !ready || !file) return;

  try {
    if (file.size > 2000000) {
      throw Error("Maximum 2 Mo");
    }

    const rows = parseCSV(
      await file.text()
    );

    const seen = new Set(
      state.sales.map(s => s.commande)
    );

    let count = 0;

    for (const sale of rows) {
      if (!seen.has(sale.commande)) {
        state.sales.push(sale);
        seen.add(sale.commande);
        count++;
      }
    }

    save();
    render();

    text(
      "notice",
      count + " vente(s) importée(s)."
    );
  } catch (error) {
    text("notice", error.message);
  } finally {
    event.target.value = "";
  }
});

// EXPORT CSV

on("exportCSV", "click", () => {
  if (!admin || !ready) return;

  const quote = value =>
    '"' + String(value).replace(/"/g, '""') + '"';

  const rows = [
    ["Date", "Commande", "Produit", "Montant", "Devise"],
    ...state.sales.map(s => [
      s.date,
      s.commande,
      s.produit,
      s.montant,
      s.devise
    ])
  ];

  download(
    "ventes_ultimate.csv",
    "\uFEFF" +
    rows.map(
      row => row.map(quote).join(";")
    ).join("\r\n"),
    "text/csv;charset=utf-8"
  );
});

// TRADUCTIONS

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

// FIREBASE

async function startFirebase() {
  try {
    status("⏳ Chargement Firebase...");

    const base =
      "https://www.gstatic.com/firebasejs/13.5.1/";

    const [
      appModule,
      authModule,
      firestoreModule
    ] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js")
    ]);

    firebase = {
      ...authModule,
      ...firestoreModule
    };

    const app = appModule.initializeApp(
      firebaseConfig
    );

    auth = firebase.getAuth(app);
    db = firebase.getFirestore(app);

    if ($("login")) {
      $("login").disabled = false;
    }

    if ($("register")) {
      $("register").disabled = false;
    }

    status("✅ Firebase chargé.");

    // CATALOGUE PUBLIC

    publicListener = firebase.onSnapshot(
      firebase.doc(
        db,
        "publicCatalog",
        "products"
      ),
      snapshot => {
        if (!snapshot.exists()) {
          renderCatalog([]);
          return;
        }

        const data = snapshot.data();

        if (
          !Array.isArray(data.products) ||
          data.products.length > 500 ||
          !data.products.every(p =>
            p &&
            typeof p.nom === "string" &&
            typeof p.categorie === "string" &&
            Number.isFinite(p.prix)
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
          "❌ Catalogue : " + errorText(error)
        );
      }
    );

    // CONNEXION

    on("loginForm", "submit", async event => {
      event.preventDefault();

      try {
        await firebase.signInWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value = "";

        text(
          "authNotice",
          "Connexion réussie."
        );
      } catch (error) {
        text(
          "authNotice",
          "Erreur : " + errorText(error)
        );
      }
    });

    // INSCRIPTION

    on("register", "click", async () => {
      try {
        await firebase.createUserWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value = "";

        text(
          "authNotice",
          "Compte créé."
        );
      } catch (error) {
        text(
          "authNotice",
          "Erreur : " + errorText(error)
        );
      }
    });

    // DECONNEXION

    on("logout", "click", async () => {
      try {
        await firebase.signOut(auth);
      } catch (error) {
        showError(error);
      }
    });

    // ETAT DE CONNEXION

    firebase.onAuthStateChanged(
      auth,
      async connectedUser => {
        const activeSession = ++session;

        clearTimeout(saveTimer);

        if (adminListener) {
          adminListener();
          adminListener = null;
        }

        resetClient();

        currentUser = connectedUser;

        adminRef = null;
        ready = false;
        dirty = false;
        writing = false;

        state = {
          products: defaults,
          sales: []
        };

        setAdmin(false);

        if ($("logout")) {
          $("logout").disabled = !currentUser;
        }

        if (!currentUser) {
          status("✅ Firebase prêt. Non connecté.");

          text(
            "roleStatus",
            "👤 Non connecté"
          );

          return;
        }

        if ($("email")) {
          $("email").value =
            currentUser.email || "";
        }

        // ADMINISTRATEUR

        if (currentUser.uid === ADMIN_UID) {
          status("⏳ Lecture administrateur...");

          try {
            const ref = firebase.doc(
              db,
              "users",
