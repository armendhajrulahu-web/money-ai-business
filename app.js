"use strict";

const $=id=>document.getElementById(id);

const ADMIN_UID="YZrWR0H2xLcgccyQ4nOiqBjmPFg1";
const KEY="mai_ultimate_v1";

const statuses=[
  "Idée","Brouillon","À vérifier","Approuvé","Publié"
];

const defaults=[
  ["Inventaire Maison PRO Mobile V3.2","Maison",19.90],
  ["Planning chauffeurs poids lourds","Transport",29.90],
  ["Suivi entretien flotte","Transport",29.90],
  ["Calculateur coûts de transport","Transport",39.90],
  ["Budget familial Excel","Maison",14.90],
  ["Planning de tournées","Transport",34.90],
  ["Suivi carburant flotte","Transport",24.90],
  ["Tableau de suivi factures","Gestion",19.90]
].map((p,i)=>({
  id:i+1,
  nom:p[0],
  categorie:p[1],
  prix:p[2],
  statut:i===0?"Brouillon":"Idée"
}));

let state={products:defaults,sales:[]};

let auth=null;
let db=null;
let firebase=null;
let user=null;

let admin=false;
let ready=false;
let adminRef=null;
let clientRef=null;

let adminListener=null;
let clientListener=null;
let publicListener=null;

let timer=null;
let session=0;
let revision=0;
let writing=false;
let dirty=false;

const status=text=>{
  $("cloudStatus").textContent=text;
};

const clientStatus=text=>{
  $("clientStatus").textContent=text;
};

const errorText=error=>
  error?.code||error?.message||String(error);

function showError(error){
  status("❌ Firebase : "+errorText(error));
}

function valid(data){
  return !!(
    data &&
    Array.isArray(data.products) &&
    Array.isArray(data.sales) &&
    data.products.every(p=>
      p &&
      typeof p.nom==="string" &&
      typeof p.categorie==="string" &&
      Number.isFinite(p.prix) &&
      p.prix>=0 &&
      p.prix<=100000 &&
      statuses.includes(p.statut)
    ) &&
    data.sales.every(s=>
      s &&
      typeof s.commande==="string" &&
      typeof s.produit==="string" &&
      Number.isFinite(s.montant) &&
      ["CHF","EUR","USD"].includes(s.devise)
    )
  );
}

function validProfile(p){
  return !!(
    p &&
    typeof p.displayName==="string" &&
    p.displayName.length<=80 &&
    ["fr","en","de","es"].includes(p.language)
  );
}

function esc(value){
  return String(value).replace(/[&<>"']/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

// ADMINISTRATION

function setAdmin(value){
  admin=Boolean(value);

  $("adminNav").hidden=!admin;

  $("dashboard").classList.toggle(
    "admin-allowed",
    admin
  );

  $("roleStatus").textContent=admin
    ?"👑 Administrateur reconnu"
    :"👤 Accès administrateur non autorisé";

  if(!admin&&location.hash==="#dashboard"){
    location.hash="#account";
  }

  render();
}

// ESPACE CLIENT

function setClient(value){
  const allowed=Boolean(value);

  $("clientNav").hidden=!allowed;
  $("client").hidden=!allowed;

  $("client").classList.toggle(
    "client-allowed",
    allowed
  );

  if(!allowed&&location.hash==="#client"){
    location.hash="#account";
  }
}

function showProfile(profile){
  if(!validProfile(profile)){
    clientStatus("❌ Profil invalide.");
    return;
  }

  $("clientName").value=profile.displayName;
  $("clientLanguage").value=profile.language;

  clientStatus("✅ Profil synchronisé.");
}

function resetClient(){
  clientRef=null;

  if(clientListener){
    clientListener();
    clientListener=null;
  }

  $("clientName").value="";
  $("clientLanguage").value="fr";

  setClient(false);
}

// AFFICHAGE ADMINISTRATION

function render(){
  const body=$("products");
  body.replaceChildren();

  if(admin){
    state.products.forEach(p=>{
      const row=document.createElement("tr");

      row.innerHTML=`
        <td>${esc(p.nom)}</td>
        <td>${esc(p.categorie)}</td>
        <td>${Number(p.prix).toFixed(2)}</td>
        <td><select></select></td>
        <td><button type="button">Retirer</button></td>
      `;

      const select=row.querySelector("select");

      statuses.forEach(s=>{
        const option=document.createElement("option");
        option.value=s;
        option.textContent=s;
        option.selected=p.statut===s;
        select.appendChild(option);
      });

      select.disabled=!ready;

      select.onchange=()=>{
        if(!admin||!ready)return;
        p.statut=select.value;
        save();
        render();
      };

      const remove=row.querySelector("button");
      remove.disabled=!ready;

      remove.onclick=()=>{
        if(!admin||!ready)return;
        if(!confirm("Retirer ce produit ?"))return;

        state.products=state.products.filter(x=>x!==p);
        save();
        render();
      };

      body.appendChild(row);
    });
  }

  $("count").textContent=admin?state.products.length:0;

  $("published").textContent=admin
    ?state.products.filter(p=>p.statut==="Publié").length
    :0;

  $("sales").textContent=admin?state.sales.length:0;

  $("revenue").textContent=admin
    ?state.sales
      .filter(s=>s.devise==="CHF")
      .reduce((a,s)=>a+s.montant,0)
      .toFixed(2)
    :"0.00";

  document.querySelectorAll(
    "#dashboard input,#dashboard button"
  ).forEach(el=>{
    el.disabled=!admin||!ready;
  });
}

// SAUVEGARDE ADMINISTRATEUR

function persist(){
  if(!admin)return;

  try{
    localStorage.setItem(KEY,JSON.stringify(state));
  }catch(error){
    $("notice").textContent="Stockage local indisponible.";
  }
}

function save(){
  if(!admin||!ready)return;

  revision++;
  dirty=true;
  persist();

  clearTimeout(timer);
  timer=setTimeout(flush,900);
}

async function flush(){
  if(!admin||!ready||!adminRef||!user||writing)return;

  const activeSession=session;
  writing=true;

  try{
    while(dirty&&activeSession===session){
      dirty=false;
      const currentRevision=revision;

      const copy=JSON.parse(JSON.stringify(state));

      status("⏳ Enregistrement Firestore...");

      await firebase.setDoc(adminRef,copy);

      if(activeSession!==session)return;

      if(currentRevision===revision){
        status("✅ Modifications synchronisées");
      }
    }
  }catch(error){
    dirty=true;
    showError(error);
  }finally{
    writing=false;
  }
}

// PRODUITS

$("addProduct").onsubmit=e=>{
  e.preventDefault();
  if(!admin||!ready)return;

  const nom=$("productName").value.trim();
  const categorie=$("productCategory").value.trim();
  const prix=Number($("productPrice").value);

  if(!nom||!categorie||!Number.isFinite(prix)||
     prix<0||prix>100000)return;

  state.products.push({
    id:Date.now(),
    nom,categorie,prix,
    statut:"Idée"
  });

  save();
  render();
  e.target.reset();
};

// CATALOGUE PUBLIC

function renderCatalog(products){
  const store=$("storefront");
  store.replaceChildren();

  products.forEach(p=>{
    const card=document.createElement("article");
    card.className="card";

    const title=document.createElement("h3");
    title.textContent=p.nom;

    const category=document.createElement("p");
    category.textContent=p.categorie;

    const price=document.createElement("p");
    price.className="price";
    price.textContent=Number(p.prix).toFixed(2)+" CHF";

    const button=document.createElement("button");
    button.disabled=true;
    button.textContent="Achat bientôt disponible";

    card.append(title,category,price,button);
    store.appendChild(card);
  });

  $("catalogStatus").textContent=products.length
    ?"✅ "+products.length+" produit(s) disponible(s)."
    :"ℹ️ Aucun produit publié pour le moment.";
}

$("publishCatalog").onclick=async()=>{
  if(!admin||!ready||!firebase)return;

  const products=state.products
    .filter(p=>p.statut==="Publié")
    .map(p=>({
      nom:p.nom,
      categorie:p.categorie,
      prix:p.prix
    }));

  if(products.length>500){
    $("publishStatus").textContent="Maximum 500 produits.";
    return;
  }

  if(!confirm(
    "Publier "+products.length+" produit(s) ?"
  ))return;

  try{
    $("publishStatus").textContent="⏳ Publication...";

    await firebase.setDoc(
      firebase.doc(db,"publicCatalog","products"),
      {products}
    );

    $("publishStatus").textContent="✅ Catalogue publié.";
  }catch(error){
    $("publishStatus").textContent=
      "❌ "+errorText(error);
  }
};

// PROFIL CLIENT

$("clientProfileForm").onsubmit=async e=>{
  e.preventDefault();
  if(!user||!clientRef||!firebase)return;

  const activeSession=session;

  const profile={
    displayName:$("clientName").value.trim(),
    language:$("clientLanguage").value
  };

  if(!profile.displayName||!validProfile(profile)){
    clientStatus("❌ Profil invalide.");
    return;
  }

  try{
    clientStatus("⏳ Enregistrement...");

    await firebase.setDoc(clientRef,profile);

    if(activeSession!==session)return;

    clientStatus("✅ Profil enregistré et synchronisé.");
  }catch(error){
    clientStatus("❌ "+errorText(error));
  }
};

// TELECHARGEMENT

function download(name,text,type){
  const url=URL.createObjectURL(
    new Blob([text],{type})
  );

  const a=document.createElement("a");
  a.href=url;
  a.download=name;

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

$("backup").onclick=()=>{
  if(!admin||!ready)return;

  download(
    "sauvegarde_ultimate.json",
    JSON.stringify(state,null,2),
    "application/json"
  );
};

$("restore").onchange=async e=>{
  const file=e.target.files[0];
  if(!admin||!ready||!file)return;

  try{
    if(file.size>2000000)throw Error("Maximum 2 Mo");

    const data=JSON.parse(await file.text());

    if(!valid(data))throw Error("Sauvegarde invalide");

    if(!confirm("Remplacer les données actuelles ?"))return;

    state=data;
    save();
    render();

    $("notice").textContent="Sauvegarde restaurée.";
  }catch(error){
    $("notice").textContent=error.message;
  }

  e.target.value="";
};

// CSV

function parseCSV(text){
  const clean=text.replace(/^\uFEFF/,"");
  const first=clean.split(/\r?\n/)[0];
  const delimiter=first.includes(";")?";":",";

  const rows=[];
  let row=[],field="",quoted=false;

  for(let i=0;i<clean.length;i++){
    const c=clean[i];

    if(c==='"'){
      if(quoted&&clean[i+1]==='"'){
        field+='"';
        i++;
      }else{
        quoted=!quoted;
      }
    }else if(!quoted&&c===delimiter){
      row.push(field);
      field="";
    }else if(!quoted&&(c==="\n"||c==="\r")){
      if(c==="\r"&&clean[i+1]==="\n")i++;

      row.push(field);
      field="";

      if(row.some(x=>x.trim()))rows.push(row);
      row=[];
    }else{
      field+=c;
    }
  }

  if(quoted)throw Error("CSV invalide");

  row.push(field);
  if(row.some(x=>x.trim()))rows.push(row);

  if(rows.length<2)throw Error("CSV vide");

  const columns=rows.shift().map(
    x=>x.trim().toLowerCase()
  );

  for(const c of [
    "date","produit","montant","devise","commande"
  ]){
    if(!columns.includes(c)){
      throw Error("Colonne manquante : "+c);
    }
  }

  return rows.map(values=>{
    const s={};

    columns.forEach((c,i)=>{
      s[c]=(values[i]||"").trim();
    });

    s.montant=Number(s.montant.replace(",","."));
    return s;
  }).filter(s=>
    Number.isFinite(s.montant)&&
    Math.abs(s.montant)<=10000000&&
    s.commande&&s.produit&&
    /^\d{4}-\d{2}-\d{2}$/.test(s.date)&&
    ["CHF","EUR","USD"].includes(s.devise)
  );
}

$("csvFile").onchange=async e=>{
  const file=e.target.files[0];
  if(!admin||!ready||!file)return;

  try{
    if(file.size>2000000)throw Error("Maximum 2 Mo");

    const rows=parseCSV(await file.text());
    const seen=new Set(state.sales.map(s=>s.commande));

    let count=0;

    for(const s of rows){
      if(!seen.has(s.commande)){
        state.sales.push(s);
        seen.add(s.commande);
        count++;
      }
    }

    save();
    render();

    $("notice").textContent=count+" vente(s) importée(s).";
  }catch(error){
    $("notice").textContent=error.message;
  }

  e.target.value="";
};

$("exportCSV").onclick=()=>{
  if(!admin||!ready)return;

  const q=v=>'"'+String(v).replace(/"/g,'""')+'"';

  const rows=[
    ["Date","Commande","Produit","Montant","Devise"],
    ...state.sales.map(s=>[
      s.date,s.commande,s.produit,s.montant,s.devise
    ])
  ];

  download(
    "ventes_ultimate.csv",
    "\uFEFF"+rows.map(
      r=>r.map(q).join(";")
    ).join("\r\n"),
    "text/csv;charset=utf-8"
  );
};

// LANGUES

const translations={
  fr:[
    "Solutions digitales et agents IA pour le monde entier",
    "Développez votre activité avec l'intelligence artificielle"
  ],
  en:[
    "Digital solutions and AI agents worldwide",
    "Grow your business with artificial intelligence"
  ],
  de:[
    "Digitale Lösungen und KI-Agenten weltweit",
    "Entwickeln Sie Ihr Geschäft mit KI"
  ],
  es:[
    "Soluciones digitales y agentes de IA para todo el mundo",
    "Impulse su negocio con inteligencia artificial"
  ]
};

$("language").onchange=e=>{
  const t=translations[e.target.value];
  $("subtitle").textContent=t[0];
  $("heroTitle").textContent=t[1];
  document.documentElement.lang=e.target.value;
};

// FIREBASE

async function startFirebase(){
  try{
    status("⏳ Chargement Firebase...");

    const base=
      "https://www.gstatic.com/firebasejs/13.5.1/";

    const [appModule,authModule,firestoreModule]=
      await Promise.all([
        import(base+"firebase-app.js"),
        import(base+"firebase-auth.js"),
        import(base+"firebase-firestore.js")
      ]);

    firebase={
      ...authModule,
      ...firestoreModule
    };

    const config={
      apiKey:"AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",
      authDomain:"money-ai-business.firebaseapp.com",
      projectId:"money-ai-business",
      storageBucket:"money-ai-business.firebasestorage.app",
      messagingSenderId:"1041347682051",
      appId:"1:1041347682051:web:13e84c51af596f02bb1336"
    };

    const app=appModule.initializeApp(config);

    auth=firebase.getAuth(app);
    db=firebase.getFirestore(app);

    $("login").disabled=false;
    $("register").disabled=false;

    status("✅ Firebase chargé.");

    // CATALOGUE PUBLIC

    publicListener=firebase.onSnapshot(
      firebase.doc(db,"publicCatalog","products"),
      snapshot=>{
        if(!snapshot.exists()){
          renderCatalog([]);
          return;
        }

        const data=snapshot.data();

        if(
          !Array.isArray(data.products) ||
          data.products.length>500 ||
          !data.products.every(p=>
            p &&
            typeof p.nom==="string" &&
            typeof p.categorie==="string" &&
            Number.isFinite(p.prix)
          )
        ){
          $("catalogStatus").textContent=
            "❌ Catalogue invalide.";
          return;
        }

        renderCatalog(data.products);
      },
      error=>{
        $("catalogStatus").textContent=
          "❌ Catalogue : "+errorText(error);
      }
    );

    // CONNEXION

    $("loginForm").onsubmit=async e=>{
      e.preventDefault();

      try{
        await firebase.signInWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value="";
        $("authNotice").textContent="Connexion réussie.";
      }catch(error){
        $("authNotice").textContent=
          "Erreur : "+errorText(error);
      }
    };

    // INSCRIPTION

    $("register").onclick=async()=>{
      try{
        await firebase.createUserWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value="";
        $("authNotice").textContent="Compte créé.";
      }catch(error){
        $("authNotice").textContent=
          "Erreur : "+errorText(error);
      }
    };

    // DECONNEXION

    $("logout").onclick=async()=>{
      try{
        await firebase.signOut(auth);
      }catch(error){
        showError(error);
      }
    };

    // UTILISATEUR CONNECTE

    firebase.onAuthStateChanged(
      auth,
      async connectedUser=>{
        const activeSession=++session;

        clearTimeout(timer);

        if(adminListener){
          adminListener();
          adminListener=null;
        }

        resetClient();

        user=connectedUser;
        adminRef=null;
        ready=false;
        dirty=false;
        writing=false;

        state={products:defaults,sales:[]};

        setAdmin(false);
        $("logout").disabled=!user;

        if(!user){
          status("✅ Firebase prêt. Non connecté.");
          $("roleStatus").textContent="👤 Non connecté";
          return;
        }

        $("email").value=user.email||"";

        // ADMINISTRATEUR

        if(user.uid===ADMIN_UID){
          status("⏳ Lecture administrateur...");

          try{
            const ref=firebase.doc(
              db,"users",user.uid,"private","dashboard"
            );

            const snapshot=await firebase.getDoc(ref);

            if(activeSession!==session)return;

            if(!snapshot.exists()){
              setAdmin(true);
              status("⚠️ Document cloud introuvable.");
              return;
            }

            if(!valid(snapshot.data())){
              throw Error("Données Firestore invalides.");
            }

            state=snapshot.data();
            adminRef=ref;
            ready=true;

            setAdmin(true);
            persist();

            status("✅ Synchronisé : "+user.email);

            adminListener=firebase.onSnapshot(
              ref,
              snapshot=>{
                if(
                  activeSession!==session ||
                  !snapshot.exists() ||
                  snapshot.metadata.hasPendingWrites ||
                  writing ||
                  dirty
                )return;

                if(valid(snapshot.data())){
                  state=snapshot.data();
                  persist();
                  render();
                }
              },
              showError
            );
          }catch(error){
            ready=false;
            setAdmin(false);
            showError(error);
          }

          return;
        }

        // CLIENT

        status("✅ Connecté : "+user.email);
        $("roleStatus").textContent="👤 Compte client";

        try{
          const ref=firebase.doc(
            db,"clients",user.uid,"profile","info"
          );

          const snapshot=await firebase.getDoc(ref);

          if(activeSession!==session)return;

          clientRef=ref;

          if(snapshot.exists()){
            if(!validProfile(snapshot.data())){
              throw Error("Profil invalide.");
            }

            showProfile(snapshot.data());
          }else{
            $("clientName").value="";
            $("clientLanguage").value="fr";
            clientStatus("✅ Espace prêt. Complétez votre profil.");
          }

          setClient(true);

          clientListener=firebase.onSnapshot(
            ref,
            snapshot=>{
              if(
                activeSession!==session ||
                !snapshot.exists() ||
                snapshot.metadata.hasPendingWrites
              )return;

              showProfile(snapshot.data());
            },
            error=>{
              clientStatus("❌ "+errorText(error));
            }
          );
        }catch(error){
          setClient(false);
          clientStatus("❌ "+errorText(error));
        }
      },
      showError
    );

  }catch(error){
    showError(error);
  }
}

// DEMARRAGE

render();
setClient(false);
startFirebase();
