const products = state.products
  .filter(product => product.statut === "Publié")
  .map(product => ({
    nom: product.nom,
    categorie: product.categorie,
    prix: product.prix
  }));
