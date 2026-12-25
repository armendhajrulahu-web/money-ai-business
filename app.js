<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#10233e">
<title>MONEY AI BUSINESS ULTIMATE</title>

<style>
:root{
  font-family:Arial,sans-serif;
  color:#14273b;
  background:#eef3f8;
}
*{box-sizing:border-box}
body{margin:0}

header{
  background:linear-gradient(125deg,#10233e,#087e8b);
  color:white;
  padding:25px 15px;
  text-align:center;
}
h1{font-size:clamp(24px,5vw,36px)}

nav{
  display:flex;
  flex-wrap:wrap;
  justify-content:center;
  gap:10px;
  margin-top:20px;
}
nav a{
  background:#ffffff25;
  color:white;
  border:1px solid #ffffff55;
  border-radius:9px;
  padding:12px;
  text-decoration:none;
  font-weight:bold;
}

main{
  max-width:1100px;
  margin:auto;
  padding:15px;
}
main>section{display:none}
main>section:target{display:block}
main:not(:has(>section:target))>#home{display:block}

#dashboard:not(.admin-allowed),
#client:not(.client-allowed){
  display:none!important;
}
[hidden]{display:none!important}

.hero{
  background:linear-gradient(120deg,#103251,#087e8b);
  color:white;
  padding:40px 20px;
  text-align:center;
  border-radius:16px;
}
.hero h2{font-size:clamp(25px,5vw,40px)}

.grid{
  display:grid;
  grid-template-columns:repeat(auto-fit,minmax(220px,1fr));
  gap:15px;
  margin:20px 0;
}
.card,.panel{
  background:white;
  padding:20px;
  border-radius:14px;
  box-shadow:0 3px 12px #00000012;
}
.panel{margin:20px 0}

.metric{
  display:block;
  font-size:30px;
  color:#087e8b;
  font-weight:bold;
}
.price{
  color:#087e8b;
  font-size:24px;
  font-weight:bold;
}

button,.btn{
  display:inline-block;
  background:#087e8b;
  color:white;
  border:0;
  border-radius:9px;
  padding:12px 15px;
  font-weight:bold;
  cursor:pointer;
  text-decoration:none;
}
button:disabled{
  opacity:.5;
  cursor:not-allowed;
}
.danger{background:#a42c42}

input,select{
  width:100%;
  padding:11px;
  margin:7px 0;
  border:1px solid #9cb2c5;
  border-radius:8px;
}
label{
  display:block;
  margin-top:10px;
  font-weight:bold;
}
.actions{
  display:flex;
  flex-wrap:wrap;
  gap:10px;
  margin:15px 0;
}
.scroll{overflow-x:auto}

table{
  width:100%;
  min-width:650px;
  border-collapse:collapse;
}
td,th{
  padding:10px;
  border-bottom:1px solid #ddd;
  text-align:left;
}
th{background:#eaf5f5}

.status{
  background:#e7f6fa;
  color:#075469;
  padding:15px;
  border-radius:10px;
  overflow-wrap:anywhere;
}
.warning{
  background:#fff3d6;
  color:#6e4800;
  padding:15px;
  border-radius:10px;
}
.notice{
  color:#087e8b;
  font-weight:bold;
  overflow-wrap:anywhere;
}

footer{
  text-align:center;
  padding:25px;
  color:#526779;
}

@media(max-width:480px){
  nav a{
    flex:1 1 40%;
    text-align:center;
  }
  main{padding:10px}
  .card,.panel{padding:15px}
}
</style>
</head>

<body>

<header>
<h1>⚡ MONEY AI BUSINESS ULTIMATE</h1>

<p id="subtitle">
Solutions digitales et agents IA pour le monde entier
</p>

<label for="language">🌍 Langue</label>
<select id="language" style="max-width:180px">
<option value="fr">Français</option>
<option value="en">English</option>
<option value="de">Deutsch</option>
<option value="es">Español</option>
</select>

<nav>
<a href="#home">🏠 Accueil</a>
<a href="#catalog">🛍️ Catalogue</a>
<a href="#agents">🤖 Agents IA</a>
<a href="#dashboard" id="adminNav" hidden>👑 Administration</a>
<a href="#client" id="clientNav" hidden>📦 Espace client</a>
<a href="#account">👤 Mon compte</a>
</nav>
</header>

<main>

<section id="home">
<div class="hero">
<h2 id="heroTitle">
Développez votre activité avec l'intelligence artificielle
</h2>
<p>
Des outils numériques pour les entreprises,
les indépendants et les professionnels du transport.
</p>
<a class="btn" href="#catalog">Découvrir nos offres</a>
</div>

<div class="grid">
<div class="card">
<h3>🌍 International</h3>
<p>Solutions numériques accessibles en ligne.</p>
</div>
<div class="card">
<h3>🚛 Transport</h3>
<p>Planification et gestion de flotte.</p>
</div>
<div class="card">
<h3>🤖 Intelligence artificielle</h3>
<p>Agents IA en préparation.</p>
</div>
</div>
</section>

<section id="catalog">
<div class="panel">
<h2>🛍️ Catalogue public</h2>
<p>Produits publiés par MONEY AI BUSINESS.</p>
<p id="catalogStatus" class="status">
Chargement du catalogue...
</p>
<div id="storefront" class="grid"></div>
</div>
</section>

<section id="agents">
<div class="panel">
<h2>🤖 Nos agents IA</h2>
<p class="warning">Services en préparation.</p>

<div class="grid">
<div class="card"><h3>🔎 JobAgent</h3><p>Recherche d'emploi et CV</p></div>
<div class="card"><h3>🚛 TransportAgent</h3><p>Transport et logistique</p></div>
<div class="card"><h3>💼 SalesAgent</h3><p>Prospection commerciale</p></div>
<div class="card"><h3>📄 AdminAgent</h3><p>Documents et devis</p></div>
<div class="card"><h3>📣 MarketingAgent</h3><p>Marketing numérique</p></div>
<div class="card"><h3>🌍 TranslateAgent</h3><p>Traduction</p></div>
<div class="card"><h3>🎧 SupportAgent</h3><p>Assistance clientèle</p></div>
</div>
</div>
</section>

<section id="dashboard">

<div class="panel">
<h2>👑 Tableau de bord administrateur</h2>
<p class="status">Accès réservé à l'administrateur.</p>
</div>

<div class="grid">
<div class="card">Produits<span class="metric" id="count">0</span></div>
<div class="card">Publiés<span class="metric" id="published">0</span></div>
<div class="card">Ventes importées<span class="metric" id="sales">0</span></div>
<div class="card">CA CHF<span class="metric" id="revenue">0.00</span></div>
</div>

<div class="panel">
<h2>Gestion des produits</h2>
<div class="scroll">
<table>
<thead>
<tr>
<th>Produit</th>
<th>Catégorie</th>
<th>Prix</th>
<th>Statut</th>
<th>Action</th>
</tr>
</thead>
<tbody id="products"></tbody>
</table>
</div>

<h3>Ajouter un produit</h3>
<form id="addProduct">
<label for="productName">Nom</label>
<input id="productName" required maxlength="100">

<label for="productCategory">Catégorie</label>
<input id="productCategory" required maxlength="40">

<label for="productPrice">Prix CHF</label>
<input id="productPrice" type="number"
min="0" max="100000" step="0.01" required>

<button type="submit">Ajouter</button>
</form>

<hr>

<h3>🌍 Publication du catalogue</h3>
<p>Seuls les produits au statut « Publié » seront visibles.</p>
<button id="publishCatalog" type="button">
Publier le catalogue
</button>
<p id="publishStatus" class="notice"></p>
</div>

<div class="panel">
<h2>📊 Ventes et sauvegardes</h2>
<p>CSV : date,produit,montant,devise,commande</p>

<label for="csvFile">Importer CSV</label>
<input id="csvFile" type="file" accept=".csv,text/csv">

<div class="actions">
<button id="exportCSV" type="button">Exporter CSV</button>
<button id="backup" type="button">Sauvegarder JSON</button>
</div>

<label for="restore">Restaurer JSON</label>
<input id="restore" type="file" accept=".json">

<p id="notice" class="notice"></p>
</div>
</section>

<section id="client" hidden>
<div class="panel">
<h2>👤 Mon espace client</h2>
<p id="clientStatus" class="status">
Chargement de votre espace...
</p>

<form id="clientProfileForm">
<label for="clientName">Nom affiché</label>
<input id="clientName" maxlength="80" required>

<label for="clientLanguage">Langue préférée</label>
<select id="clientLanguage">
<option value="fr">Français</option>
<option value="en">English</option>
<option value="de">Deutsch</option>
<option value="es">Español</option>
</select>

<button type="submit">💾 Enregistrer mon profil</button>
</form>
</div>

<div class="grid">
<div class="card">
<h3>📦 Mes produits</h3>
<p>Les achats seront disponibles après l'activation des paiements.</p>
</div>
<div class="card">
<h3>🤖 Mes agents IA</h3>
<p>Activation future des services souscrits.</p>
</div>
<div class="card">
<h3>💳 Mes abonnements</h3>
<p>Abonnements non activés.</p>
</div>
</div>
</section>

<section id="account">
<div class="panel">
<h2>👤 Mon compte</h2>
<h3>☁️ Synchronisation Firebase</h3>

<p id="cloudStatus" class="status">
⏳ Initialisation Firebase...
</p>

<p id="roleStatus" class="status">
Vérification des autorisations...
</p>

<form id="loginForm">
<label for="email">Adresse e-mail</label>
<input id="email" type="email" autocomplete="email" required>

<label for="password">Mot de passe</label>
<input id="password" type="password"
autocomplete="current-password" minlength="6" required>

<div class="actions">
<button id="login" type="submit" disabled>Connexion</button>
<button id="register" type="button" disabled>Créer un compte</button>
<button id="logout" type="button" class="danger" disabled>
Déconnexion
</button>
</div>
</form>

<p id="authNotice" class="notice"></p>
<p class="warning">
Ne partagez jamais votre mot de passe.
Conservez une sauvegarde de vos données.
</p>
</div>
</section>

</main>

<footer>
MONEY AI BUSINESS ULTIMATE<br>
Plateforme internationale en développement<br>
Paiements et agents IA non activés
</footer>

<script>
window.addEventListener("error",event=>{
  const element=document.getElementById("cloudStatus");
  if(element){
    element.textContent="❌ JavaScript : "+event.message;
  }
});

window.addEventListener("unhandledrejection",event=>{
  const element=document.getElementById("cloudStatus");
  if(element){
    element.textContent=
      "❌ Chargement : "+
      (event.reason?.message||String(event.reason));
  }
});

setTimeout(()=>{
  const element=document.getElementById("cloudStatus");
  if(element&&element.textContent.includes("Initialisation Firebase")){
    element.textContent=
      "❌ app.js absent ou erreur de chargement.";
  }
},12000);
</script>

<script type="module" src="./app.js"></script>

</body>
</html>
