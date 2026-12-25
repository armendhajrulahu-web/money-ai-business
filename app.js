"use strict";

// MONEY AI BUSINESS ULTIMATE
// Firebase + Administration + Clients + Catalogue

const $ = id => document.getElementById(id);

const ADMIN_UID = "YZrWR0H2xLcgccyQ4nOiqBjmPFg1";

const config = {
  apiKey: "AIzaSyDrmbCEaGjchOoP2awofEEJjzCJgiGhsYA",
  authDomain: "money-ai-business.firebaseapp.com",
  projectId: "money-ai-business",
  storageBucket: "money-ai-business.firebasestorage.app",
  messagingSenderId: "1041347682051",
  appId: "1:1041347682051:web:13e84c51af596f02bb1336"
};

const KEY = "mai_ultimate_v1";

const statuses = [
  "Idée", "Brouillon", "À vérifier",
  "Approuvé", "Publié"
];

const defaults = [
  ["Inventaire Maison PRO Mobile V3.2","Maison",19.90],
  ["Planning chauffeurs poids lourds","Transport",29.90],
  ["Suivi entretien flotte","Transport",29.90],
  ["Calculateur coûts de transport","Transport",39.90],
  ["Budget familial Excel","Maison",14.90],
  ["Planning de tournées","Transport",34.90],
  ["Suivi carburant flotte","Transport",24.90],
  ["Tableau de suivi factures","Gestion",19.90]
].map((p,i) => ({
  id:i+1,
  nom:p[0],
  categorie:p[1],
  prix:p[2],
  statut:i===0?"Brouillon":"Idée"
}));

let state = {products:defaults,sales:[]};

let fb,auth,db,user,adminRef,clientRef;
let admin=false,ready=false;
let adminUnsub=null,clientUnsub=null;
let timer=null,session=0,revision=0;
let writing=false,dirty=false;

const text=(id,value)=>{
  if($(id))$(id).textContent=value;
};

const status=value=>text("cloudStatus",value);
const clientStatus=value=>text("clientStatus",value);

const err=e=>e?.code||e?.message||String(e);

const on=(id,event,fn)=>{
  if($(id))$(id).addEventListener(event,fn);
};

function valid(d){
  return !!(
    d &&
    Array.isArray(d.products) &&
    Array.isArray(d.sales) &&
    d.products.length<=5000 &&
    d.sales.length<=100000 &&
    d.products.every(p=>
      p &&
      typeof p.nom==="string" &&
      typeof p.categorie==="string" &&
      Number.isFinite(p.prix) &&
      p.prix>=0 &&
      p.prix<=100000 &&
      statuses.includes(p.statut)
    ) &&
    d.sales.every(s=>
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

function esc(v){
  return String(v).replace(/[&<>"']/g,c=>({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

// ACCES ADMINISTRATEUR

function setAdmin(value){
  admin=!!value;

  if($("adminNav"))$("adminNav").hidden=!admin;

  if($("dashboard")){
    $("dashboard").classList.toggle(
      "admin-allowed",admin
    );
  }

  text("roleStatus",admin
    ?"👑 Administrateur reconnu"
    :"👤 Accès administrateur non autorisé"
  );

  if(!admin&&location.hash==="#dashboard"){
    location.hash="#account";
  }

  render();
}

// ACCES CLIENT

function setClient(value){
  const allowed=!!value;

  if($("clientNav"))$("clientNav").hidden=!allowed;

  if($("client")){
    $("client").hidden=!allowed;
    $("client").classList.toggle(
      "client-allowed",allowed
    );
  }

  if(!allowed&&location.hash==="#client"){
    location.hash="#account";
  }
}

function resetClient(){
  if(clientUnsub){
    clientUnsub();
    clientUnsub=null;
  }

  clientRef=null;

  if($("clientName"))$("clientName").value="";
  if($("clientLanguage"))$("clientLanguage").value="fr";

  setClient(false);
}

function showProfile(p){
  if(!validProfile(p)){
    clientStatus("❌ Profil invalide.");
    return;
  }

  if($("clientName"))$("clientName").value=p.displayName;
  if($("clientLanguage"))$("clientLanguage").value=p.language;

  clientStatus("✅ Profil synchronisé.");
}

// TABLEAU DE BORD

function render(){
  const body=$("products");

  if(body){
    body.replaceChildren();

    if(admin){
      state.products.forEach(p=>{
        const row=document.createElement("tr");

        row.innerHTML=`
          <td>${esc(p.nom)}</td>
          <td>${esc(p.categorie)}</td>
          <td>${p.prix.toFixed(2)}</td>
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
          if(!ready)return;
          p.statut=select.value;
          save();
          render();
        };

        const remove=row.querySelector("button");
        remove.disabled=!ready;

        remove.onclick=()=>{
          if(!ready||!confirm("Retirer ce produit ?"))return;

          state.products=state.products.filter(x=>x!==p);
          save();
          render();
        };

        body.appendChild(row);
      });
    }
  }

  text("count",admin?state.products.length:0);

  text("published",admin
    ?state.products.filter(p=>p.statut==="Publié").length
    :0
  );

  text("sales",admin?state.sales.length:0);

  text("revenue",admin
    ?state.sales.filter(s=>s.devise==="CHF")
      .reduce((a,s)=>a+s.montant,0).toFixed(2)
    :"0.00"
  );

  document.querySelectorAll(
    "#dashboard input,#dashboard button,#dashboard select"
  ).forEach(el=>el.disabled=!admin||!ready);
}

// SAUVEGARDE

function persist(){
  if(!admin)return;

  try{
    localStorage.setItem(KEY,JSON.stringify(state));
  }catch(e){
    text("notice","Stockage local indisponible.");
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

  const currentSession=session;
  writing=true;

  try{
    while(dirty&&currentSession===session){
      dirty=false;
      const currentRevision=revision;
      const copy=JSON.parse(JSON.stringify(state));

      status("⏳ Enregistrement Firestore...");

      await fb.setDoc(adminRef,copy);

      if(currentSession!==session)return;

      if(currentRevision===revision){
        status("✅ Modifications synchronisées");
      }
    }
  }catch(e){
    dirty=true;
    status("❌ "+err(e));
  }finally{
    writing=false;
  }
}

// PRODUITS

on("addProduct","submit",e=>{
  e.preventDefault();
  if(!admin||!ready)return;

  const nom=$("productName").value.trim();
  const categorie=$("productCategory").value.trim();
  const prix=Number($("productPrice").value);

  if(!nom||!categorie||!Number.isFinite(prix)||
     prix<0||prix>100000)return;

  state.products.push({
    id:Date.now(),
    nom,categorie,prix,statut:"Idée"
  });

  save();
  render();
  e.target.reset();
});

// CATALOGUE PUBLIC

function renderCatalog(products){
  const store=$("storefront");
  if(!store)return;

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
    price.textContent=p.prix.toFixed(2)+" CHF";

    const button=document.createElement("button");
    button.disabled=true;
    button.textContent="Achat bientôt disponible";

    card.append(title,category,price,button);
    store.appendChild(card);
  });

  text("catalogStatus",products.length
    ?"✅ "+products.length+" produit(s) disponible(s)."
    :"ℹ️ Aucun produit publié."
  );
}

on("publishCatalog","click",async()=>{
  if(!admin||!ready||!fb)return;

  const products=state.products
    .filter(p=>p.statut==="Publié")
    .map(p=>({
      nom:p.nom,
      categorie:p.categorie,
      prix:p.prix
    }));

  if(products.length>500){
    text("publishStatus","Maximum 500 produits.");
    return;
  }

  if(!confirm("Publier "+products.length+" produit(s) ?")){
    return;
  }

  try{
    text("publishStatus","⏳ Publication...");

    await fb.setDoc(
      fb.doc(db,"publicCatalog","products"),
      {products}
    );

    text("publishStatus","✅ Catalogue publié.");
  }catch(e){
    text("publishStatus","❌ "+err(e));
  }
});

// PROFIL CLIENT

on("clientProfileForm","submit",async e=>{
  e.preventDefault();

  if(!user||!clientRef||!fb)return;

  const currentSession=session;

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

    await fb.setDoc(clientRef,profile);

    if(currentSession===session){
      clientStatus("✅ Profil enregistré et synchronisé.");
    }
  }catch(e){
    clientStatus("❌ "+err(e));
  }
});

// FICHIERS

function download(name,content,type){
  const url=URL.createObjectURL(
    new Blob([content],{type})
  );

  const a=document.createElement("a");
  a.href=url;
  a.download=name;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

on("backup","click",()=>{
  if(!admin||!ready)return;

  download(
    "sauvegarde_ultimate.json",
    JSON.stringify(state,null,2),
    "application/json"
  );
});

on("restore","change",async e=>{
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

    text("notice","Sauvegarde restaurée.");
  }catch(error){
    text("notice",error.message);
  }

  e.target.value="";
});

// CSV

function parseCSV(textValue){
  const clean=textValue.replace(/^\uFEFF/,"");
  const first=clean.split(/\r?\n/)[0];
  const sep=first.includes(";")?";":",";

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
    }else if(!quoted&&c===sep){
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

on("csvFile","change",async e=>{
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

    text("notice",count+" vente(s) importée(s).");
  }catch(error){
    text("notice",error.message);
  }

  e.target.value="";
});

on("exportCSV","click",()=>{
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
});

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

on("language","change",e=>{
  const t=translations[e.target.value];
  if(!t)return;

  text("subtitle",t[0]);
  text("heroTitle",t[1]);

  document.documentElement.lang=e.target.value;
});

// FIREBASE

async function start(){
  try{
    status("⏳ Chargement Firebase...");

    const base=
      "https://www.gstatic.com/firebasejs/13.5.1/";

    const [appM,authM,fsM]=await Promise.all([
      import(base+"firebase-app.js"),
      import(base+"firebase-auth.js"),
      import(base+"firebase-firestore.js")
    ]);

    fb={...authM,...fsM};

    const app=appM.initializeApp(config);

    auth=fb.getAuth(app);
    db=fb.getFirestore(app);

    if($("login"))$("login").disabled=false;
    if($("register"))$("register").disabled=false;

    status("✅ Firebase chargé.");

    // CATALOGUE PUBLIC

    fb.onSnapshot(
      fb.doc(db,"publicCatalog","products"),
      snapshot=>{
        if(!snapshot.exists()){
          renderCatalog([]);
          return;
        }

        const d=snapshot.data();

        if(
          !Array.isArray(d.products) ||
          d.products.length>500 ||
          !d.products.every(p=>
            p &&
            typeof p.nom==="string" &&
            typeof p.categorie==="string" &&
            Number.isFinite(p.prix)
          )
        ){
          text("catalogStatus","❌ Catalogue invalide.");
          return;
        }

        renderCatalog(d.products);
      },
      e=>text("catalogStatus","❌ "+err(e))
    );

    // CONNEXION

    on("loginForm","submit",async e=>{
      e.preventDefault();

      try{
        await fb.signInWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value="";
        text("authNotice","Connexion réussie.");
      }catch(error){
        text("authNotice","Erreur : "+err(error));
      }
    });

    // INSCRIPTION

    on("register","click",async()=>{
      try{
        await fb.createUserWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value
        );

        $("password").value="";
        text("authNotice","Compte créé.");
      }catch(error){
        text("authNotice","Erreur : "+err(error));
      }
    });

    // DECONNEXION

    on("logout","click",async()=>{
      try{
        await fb.signOut(auth);
      }catch(error){
        status("❌ "+err(error));
      }
    });

    // ETAT DE CONNEXION

    fb.onAuthStateChanged(auth,async connectedUser=>{
      const activeSession=++session;

      clearTimeout(timer);

      if(adminUnsub){
        adminUnsub();
        adminUnsub=null;
      }

      resetClient();

      user=connectedUser;
      adminRef=null;
      ready=false;
      dirty=false;
      writing=false;

      state={products:defaults,sales:[]};

      setAdmin(false);

      if($("logout")){
        $("logout").disabled=!user;
      }

      if(!user){
        status("✅ Firebase prêt. Non connecté.");
        text("roleStatus","👤 Non connecté");
        return;
      }

      if($("email")){
        $("email").value=user.email||"";
      }

      // ADMINISTRATEUR

      if(user.uid===ADMIN_UID){
        status("⏳ Lecture administrateur...");

        try{
          const ref=fb.doc(
            db,"users",user.uid,"private","dashboard"
          );

          const snapshot=await fb.getDoc(ref);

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

          adminUnsub=fb.onSnapshot(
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
            e=>status("❌ "+err(e))
          );
        }catch(error){
          ready=false;
          setAdmin(false);
          status("❌ "+err(error));
        }

        return;
      }

      // CLIENT

      status("✅ Connecté : "+user.email);
      text("roleStatus","👤 Compte client");

      try{
        const ref=fb.doc(
          db,"clients",user.uid,"profile","info"
        );

        const snapshot=await fb.getDoc(ref);

        if(activeSession!==session)return;

        clientRef=ref;

        if(snapshot.exists()){
          if(!validProfile(snapshot.data())){
            throw Error("Profil invalide.");
          }

          showProfile(snapshot.data());
        }else{
          clientStatus(
            "✅ Espace prêt. Complétez votre profil."
          );
        }

        setClient(true);

        clientUnsub=fb.onSnapshot(
          ref,
          snapshot=>{
            if(
              activeSession!==session ||
              !snapshot.exists() ||
              snapshot.metadata.hasPendingWrites
            )return;

            showProfile(snapshot.data());
          },
          e=>clientStatus("❌ "+err(e))
        );
      }catch(error){
        setClient(false);
        clientStatus("❌ "+err(error));
      }
    });

  }catch(error){
    status("❌ Firebase : "+err(error));
  }
}

// DEMARRAGE

render();
setClient(false);
start();
