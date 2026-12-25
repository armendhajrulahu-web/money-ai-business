"use strict";

// MONEY AI BUSINESS ULTIMATE
// Application et synchronisation Firebase

const $ = id => document.getElementById(id);

const ADMIN_UID =
  "YZrWR0H2xLcgccyQ4nOiqBjmPFg1";

const KEY = "mai_ultimate_v1";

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

let admin = false;
let ready = false;

let auth = null;
let db = null;
let currentUser = null;
let reference = null;
let unsubscribe = null;

let saveTimer = null;
let session = 0;
let revision = 0;
let writing = false;
let dirty = false;
let setDocFunction = null;

function status(text) {
  $("cloudStatus").textContent = text;
}

function errorText(error) {
  return error?.code ||
    error?.message ||
    String(error);
}

function showError(error) {
  status("❌ Firebase : " + errorText(error));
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

function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );
}

// CONTROLE ADMINISTRATEUR

function setAdmin(value) {
  admin = Boolean(value);

  $("adminNav").hidden = !admin;

  $("dashboard").classList.toggle(
    "admin-allowed",
    admin
  );

  $("roleStatus").textContent = admin
    ? "👑 Administrateur reconnu"
    : "👤 Accès administrateur non autorisé";

  if (!admin && location.hash === "#dashboard") {
    location.hash = "#account";
  }

  render();
}

// AFFICHAGE DES PRODUITS

function render() {
  const body = $("products");
  const store = $("storefront");

  body.replaceChildren();
  store.replaceChildren();

  const visibleProducts = admin
    ? state.products
    : defaults;

  visibleProducts.forEach(product => {
    const card = document.createElement("article");
    card.className = "card";

    card.innerHTML = `
      <h3>${escapeHTML(product.nom)}</h3>
      <p>${escapeHTML(product.categorie)}</p>
      <p class="price">
        ${Number(product.prix).toFixed(2)} CHF
      </p>
      <button disabled>
        Achat bientôt disponible
      </button>
    `;

    store.appendChild(card);

    if (!admin) return;

    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHTML(product.nom)}</td>
      <td>${escapeHTML(product.categorie)}</td>
      <td>${Number(product.prix).toFixed(2)}</td>
      <td><select></select></td>
      <td>
        <button type="button">Retirer</button>
      </td>
    `;

    const select = row.querySelector("select");

    statuses.forEach(value => {
      const option = document.createElement("option");

      option.value = value;
      option.textContent = value;
      option.selected = product.statut === value;

      select.appendChild(option);
    });

    select.disabled = !ready;

    select.addEventListener("change", () => {
      if (!admin || !ready) return;

      product.statut = select.value;

      save();
      render();
    });

    const removeButton = row.querySelector("button");

    removeButton.disabled = !ready;

    removeButton.addEventListener("click", () => {
      if (!admin || !ready) return;

      if (!confirm("Retirer ce produit ?")) {
        return;
      }

      state.products = state.products.filter(
        item => item !== product
      );

      save();
      render();
    });

    body.appendChild(row);
  });

  $("count").textContent = admin
    ? state.products.length
    : 0;

  $("published").textContent = admin
    ? state.products.filter(
        p => p.statut === "Publié"
      ).length
    : 0;

  $("sales").textContent = admin
    ? state.sales.length
    : 0;

  $("revenue").textContent = admin
    ? state.sales
        .filter(s => s.devise === "CHF")
        .reduce((total, s) => total + s.montant, 0)
        .toFixed(2)
    : "0.00";

  document.querySelectorAll(
    "#dashboard input, #dashboard button"
  ).forEach(element => {
    element.disabled = !admin || !ready;
  });
}

// SAUVEGARDE LOCALE

function persist() {
  if (!admin) return;

  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(state)
    );
  } catch (error) {
    $("notice").textContent =
      "Stockage local indisponible.";
  }
}

// SAUVEGARDE FIRESTORE

function save() {
  if (!admin || !ready) return;

  revision++;
  dirty = true;

  persist();

  clearTimeout(saveTimer);

  saveTimer = setTimeout(
    flush,
    900
  );
}

async function flush() {
  if (
    !admin ||
    !ready ||
    !reference ||
    !currentUser ||
    !setDocFunction ||
    writing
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

      await setDocFunction(
        reference,
        copy
      );

      if (activeSession !== session) {
        return;
      }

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

// TELECHARGEMENT

function download(name, text, type) {
  const blob = new Blob(
    [text],
    { type }
  );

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

// AJOUTER UN PRODUIT

$("addProduct").addEventListener(
  "submit",
  event => {
    event.preventDefault();

    if (!admin || !ready) return;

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
  }
);

// SAUVEGARDE JSON

$("backup").addEventListener("click", () => {
  if (!admin || !ready) return;

  download(
    "sauvegarde_ultimate.json",
    JSON.stringify(state, null, 2),
    "application/json"
  );
});

// RESTAURATION JSON

$("restore").addEventListener(
  "change",
  async event => {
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

      $("notice").textContent =
        "Sauvegarde restaurée.";
    } catch (error) {
      $("notice").textContent =
        error.message;
    } finally {
      event.target.value = "";
    }
  }
);

// LECTURE CSV

function parseCSV(text) {
  const clean = text.replace(/^\uFEFF/, "");

  const first = clean.split(/\r?\n/)[0];

  const delimiter = first.includes(";")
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
      character === delimiter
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
    throw Error("CSV invalide");
  }

  row.push(field);

  if (row.some(value => value.trim())) {
    rows.push(row);
  }

  if (rows.length < 2) {
    throw Error("CSV vide");
  }

  const columns = rows.shift().map(
    value => value.trim().toLowerCase()
  );

  for (const column of [
    "date",
    "produit",
    "montant",
    "devise",
    "commande"
  ]) {
    if (!columns.includes(column)) {
      throw Error(
        "Colonne manquante : " + column
      );
    }
  }

  return rows.map(values => {
    const sale = {};

    columns.forEach((column, i) => {
      sale[column] =
        (values[i] || "").trim();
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

// IMPORTATION CSV

$("csvFile").addEventListener(
  "change",
  async event => {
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

      $("notice").textContent =
        count + " vente(s) importée(s).";
    } catch (error) {
      $("notice").textContent =
        error.message;
    } finally {
      event.target.value = "";
    }
  }
);

// EXPORTATION CSV

$("exportCSV").addEventListener(
  "click",
  () => {
    if (!admin || !ready) return;

    const quote = value =>
      '"' +
      String(value).replace(/"/g, '""') +
      '"';

    const rows = [
      [
        "Date",
        "Commande",
        "Produit",
        "Montant",
        "Devise"
      ],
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
  }
);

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

$("language").addEventListener(
  "change",
  event => {
    const language = event.target.value;
    const translation = translations[language];

    $("subtitle").textContent =
      translation[0];

    $("heroTitle").textContent =
      translation[1];

    document.documentElement.lang =
      language;
  }
);

// INITIALISATION FIREBASE

async function startFirebase() {
  try {
    status(
      "⏳ Chargement des bibliothèques Firebase..."
    );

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

    const firebaseConfig = {
      apiKey:
        "AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",

      authDomain:
        "money-ai-business.firebaseapp.com",

      projectId:
        "money-ai-business",

      storageBucket:
        "money-ai-business.firebasestorage.app",

      messagingSenderId:
        "1041347682051",

      appId:
        "1:1041347682051:web:13e84c51af596f02bb1336"
    };

    const app = appModule.initializeApp(
      firebaseConfig
    );

    auth = authModule.getAuth(app);

    db = firestoreModule.getFirestore(app);

    setDocFunction = firestoreModule.setDoc;

    $("login").disabled = false;
    $("register").disabled = false;

    status(
      "✅ Firebase chargé. Vérification du compte..."
    );

    // CONNEXION

    $("loginForm").addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        try {
          await authModule.signInWithEmailAndPassword(
            auth,
            $("email").value.trim(),
            $("password").value
          );

          $("password").value = "";

          $("authNotice").textContent =
            "Connexion réussie.";
        } catch (error) {
          $("authNotice").textContent =
            "Erreur : " + errorText(error);
        }
      }
    );

    // CREATION DE COMPTE

    $("register").addEventListener(
      "click",
      async () => {
        try {
          await authModule.createUserWithEmailAndPassword(
            auth,
            $("email").value.trim(),
            $("password").value
          );

          $("password").value = "";

          $("authNotice").textContent =
            "Compte créé.";
        } catch (error) {
          $("authNotice").textContent =
            "Erreur : " + errorText(error);
        }
      }
    );

    // DECONNEXION

    $("logout").addEventListener(
      "click",
      async () => {
        try {
          await authModule.signOut(auth);
        } catch (error) {
          showError(error);
        }
      }
    );

    // ETAT DE CONNEXION

    authModule.onAuthStateChanged(
      auth,
      async user => {
        const activeSession = ++session;

        clearTimeout(saveTimer);

        if (unsubscribe) {
          unsubscribe();
          unsubscribe = null;
        }

        ready = false;
        dirty = false;
        writing = false;

        currentUser = user;
        reference = null;

        state = {
          products: defaults,
          sales: []
        };

        setAdmin(false);

        $("logout").disabled = !user;

        if (!user) {
          status(
            "✅ Firebase prêt. Non connecté."
          );

          $("roleStatus").textContent =
            "👤 Non connecté";

          return;
        }

        $("email").value = user.email || "";

        // VERIFICATION ADMINISTRATEUR

        if (user.uid !== ADMIN_UID) {
          status(
            "✅ Connecté : " + user.email
          );

          $("roleStatus").textContent =
            "👤 Compte client. Administration interdite.";

          return;
        }

        status(
          "⏳ Lecture des données Firestore..."
        );

        try {
          const documentReference =
            firestoreModule.doc(
              db,
              "users",
              user.uid,
              "private",
              "dashboard"
            );

          const snapshot =
            await firestoreModule.getDoc(
              documentReference
            );

          if (activeSession !== session) {
            return;
          }

          // NE PAS ECRASER LES DONNEES EXISTANTES

          if (!snapshot.exists()) {
            setAdmin(true);

            status(
              "⚠️ Document cloud introuvable. " +
              "Vérifiez Firestore. " +
              "Aucune écriture effectuée."
            );

            return;
          }

          const data = snapshot.data();

          if (!valid(data)) {
            throw Error(
              "Données Firestore invalides."
            );
          }

          state = data;

          reference = documentReference;
          ready = true;

          setAdmin(true);
          persist();

          status(
            "✅ Synchronisé : " + user.email
          );

          // SYNCHRONISATION EN TEMPS REEL

          unsubscribe =
            firestoreModule.onSnapshot(
              documentReference,
              snapshot => {
                if (activeSession !== session) {
                  return;
                }

                if (!snapshot.exists()) {
                  return;
                }

                if (
                  snapshot.metadata.hasPendingWrites ||
                  writing ||
                  dirty
                ) {
                  return;
                }

                const remoteData =
                  snapshot.data();

                if (valid(remoteData)) {
                  state = remoteData;
                  persist();
                  render();
                }
              },
              showError
            );

        } catch (error) {
          ready = false;
          setAdmin(false);
          showError(error);
        }

      },
      showError
    );

  } catch (error) {
    showError(error);
  }
}

// DEMARRAGE

render();
startFirebase();
