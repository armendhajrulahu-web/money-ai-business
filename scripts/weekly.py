import csv
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo


# ==========================================
# MONEY AI BUSINESS ULTIMATE
# MOTEUR DE RECHERCHE COMMERCIALE
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

CATALOGUE = BASE_DIR / "catalogue" / "produits.json"

DOSSIER_RAPPORTS = BASE_DIR / "rapports"

DOSSIER_RAPPORTS.mkdir(
    parents=True,
    exist_ok=True
)

DATE = datetime.now(
    ZoneInfo("Europe/Zurich")
)

DATE_RAPPORT = DATE.strftime("%d.%m.%Y")
HEURE_RAPPORT = DATE.strftime("%H:%M")


# ==========================================
# SECTEURS AUTORISES
# ==========================================

SECTEURS = [
    {
        "nom": "Produits numeriques",
        "recherche": (
            "digital products templates "
            "small business market"
        ),
        "produit": "Modeles numeriques pratiques",
        "prix": 19.90,
        "cout": 0,
        "difficulte": "Faible"
    },
    {
        "nom": "Intelligence artificielle",
        "recherche": (
            "AI automation tools "
            "small business opportunities"
        ),
        "produit": "Service d'automatisation IA",
        "prix": 99.00,
        "cout": 20,
        "difficulte": "Moyenne"
    },
    {
        "nom": "Applications mobiles",
        "recherche": (
            "mobile productivity apps "
            "small business trends"
        ),
        "produit": "Application de productivite",
        "prix": 9.90,
        "cout": 30,
        "difficulte": "Elevee"
    },
    {
        "nom": "Commerce en ligne",
        "recherche": (
            "ecommerce digital products "
            "online business trends"
        ),
        "produit": "Produit numerique pour boutique",
        "prix": 24.90,
        "cout": 10,
        "difficulte": "Moyenne"
    },
    {
        "nom": "Outils pour PME",
        "recherche": (
            "small business spreadsheet "
            "templates productivity"
        ),
        "produit": "Tableau de bord pour PME",
        "prix": 39.90,
        "cout": 0,
        "difficulte": "Faible"
    }
]


# ==========================================
# EXCLUSIONS
# ==========================================

MOTS_EXCLUS = [
    "transport",
    "transports",
    "logistique",
    "logistics",
    "trucking",
    "chauffeur",
    "poids lourd",
    "freight",
    "shipping",
    "livraison",
    "delivery"
]


def est_exclu(texte):
    texte = texte.lower()

    return any(
        re.search(
            r"\b" + re.escape(mot) + r"\b",
            texte
        )
        for mot in MOTS_EXCLUS
    )


# ==========================================
# CHARGEMENT DU CATALOGUE
# ==========================================

def charger_catalogue():

    if not CATALOGUE.exists():
        raise FileNotFoundError(
            "Catalogue introuvable : "
            + str(CATALOGUE)
        )

    with CATALOGUE.open(
        "r",
        encoding="utf-8"
    ) as fichier:

        produits = json.load(fichier)

    if not isinstance(produits, list):
        raise ValueError(
            "Le catalogue doit contenir une liste"
        )

    return produits


# ==========================================
# STATISTIQUES
# ==========================================

def analyser_catalogue(produits):

    statistiques = {
        "total": len(produits),
        "publies": 0,
        "brouillons": 0,
        "idees": 0,
        "autres": 0
    }

    for produit in produits:

        statut = str(
            produit.get("statut", "Idée")
        ).strip().lower()

        if statut in ["publié", "publie"]:
            statistiques["publies"] += 1

        elif statut == "brouillon":
            statistiques["brouillons"] += 1

        elif statut in ["idée", "idee"]:
            statistiques["idees"] += 1

        else:
            statistiques["autres"] += 1

    return statistiques


# ==========================================
# RECHERCHE INTERNET
# ==========================================

def rechercher_actualites(recherche):

    parametres = urllib.parse.urlencode({
        "q": recherche,
        "hl": "fr",
        "gl": "CH",
        "ceid": "CH:fr"
    })

    url = (
        "https://news.google.com/rss/search?"
        + parametres
    )

    requete = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0"
        }
    )

    with urllib.request.urlopen(
        requete,
        timeout=20
    ) as reponse:

        contenu = reponse.read()

    racine = ET.fromstring(contenu)

    resultats = []

    for item in racine.findall(".//item"):

        titre = item.findtext(
            "title",
            default=""
        ).strip()

        lien = item.findtext(
            "link",
            default=""
        ).strip()

        date = item.findtext(
            "pubDate",
            default=""
        ).strip()

        if not titre or not lien:
            continue

        if est_exclu(titre):
            continue

        resultats.append({
            "titre": titre,
            "lien": lien,
            "date": date
        })

        if len(resultats) >= 3:
            break

    return resultats


# ==========================================
# ANALYSE COMMERCIALE
# ==========================================

def analyser_opportunite(secteur, actualites):

    prix = secteur["prix"]
    cout = secteur["cout"]

    # Hypothese illustrative :
    # 10 ventes ou prestations par mois.
    # Les frais variables et taxes ne sont
    # pas inclus dans ce calcul simplifie.

    ventes_hypothetiques = 10

    chiffre_affaires = (
        prix * ventes_hypothetiques
    )

    resultat_illustratif = (
        chiffre_affaires - cout
    )

    difficulte = secteur["difficulte"]

    score = 50

    if difficulte == "Faible":
        score += 20

    elif difficulte == "Moyenne":
        score += 10

    # Bonus indicatif pour les sources trouvees.
    # Ce score ne mesure pas la demande reelle.
    score += min(
        len(actualites) * 5,
        15
    )

    return {
        "secteur": secteur["nom"],
        "produit": secteur["produit"],
        "prix": prix,
        "cout": cout,
        "chiffre_affaires": chiffre_affaires,
        "resultat": resultat_illustratif,
        "score": score,
        "difficulte": difficulte,
        "actualites": actualites
    }


# ==========================================
# EXPORT CSV
# ==========================================

def exporter_catalogue(produits):

    chemin = (
        DOSSIER_RAPPORTS / "catalogue.csv"
    )

    with chemin.open(
        "w",
        newline="",
        encoding="utf-8-sig"
    ) as fichier:

        writer = csv.writer(
            fichier,
            delimiter=";"
        )

        writer.writerow([
            "Produit",
            "Categorie",
            "Prix CHF",
            "Statut"
        ])

        for produit in produits:

            writer.writerow([
                produit.get("nom", ""),
                produit.get("categorie", ""),
                produit.get("prix", 0),
                produit.get("statut", "")
            ])


# ==========================================
# GENERATION DU RAPPORT
# ==========================================

def generer_rapport(
    statistiques,
    opportunites,
    erreurs
):

    lignes = [
        "# MONEY AI BUSINESS ULTIMATE",
        "",
        "## RAPPORT COMMERCIAL QUOTIDIEN",
        "",
        f"Date : {DATE_RAPPORT}",
        f"Heure suisse : {HEURE_RAPPORT}",
        "",
        "## TABLEAU DE BORD",
        "",
        (
            "Produits enregistres : "
            f"{statistiques['total']}"
        ),
        (
            "Produits publies : "
            f"{statistiques['publies']}"
        ),
        (
            "Brouillons : "
            f"{statistiques['brouillons']}"
        ),
        (
            "Idees : "
            f"{statistiques['idees']}"
        ),
        "",
        "## RECHERCHE COMMERCIALE",
        ""
    ]

    for numero, opportunite in enumerate(
        opportunites,
        start=1
    ):

        lignes.extend([
            (
                f"### {numero}. "
                f"{opportunite['secteur']}"
            ),
            "",
            (
                "Produit envisage : "
                f"{opportunite['produit']}"
            ),
            (
                "Prix indicatif : "
                f"{opportunite['prix']:.2f} CHF"
            ),
            (
                "Cout de lancement suppose : "
                f"{opportunite['cout']:.2f} CHF"
            ),
            (
                "Difficulte estimee : "
                f"{opportunite['difficulte']}"
            ),
            (
                "Score exploratoire : "
                f"{opportunite['score']}/100"
            ),
            "",
            "### Simulation illustrative",
            "",
            "Hypothese : 10 ventes par mois.",
            (
                "Chiffre d'affaires hypothetique : "
                f"{opportunite['chiffre_affaires']:.2f} CHF"
            ),
            (
                "Montant apres cout de lancement "
                "suppose : "
                f"{opportunite['resultat']:.2f} CHF"
            ),
            "",
            (
                "Attention : ce montant n'est pas "
                "un benefice previsionnel. "
                "Il exclut notamment les commissions, "
                "charges, taxes et autres depenses."
            ),
            "",
            "### Sources recentes trouvees",
            ""
        ])

        if opportunite["actualites"]:

            for actualite in opportunite["actualites"]:

                lignes.append(
                    "- "
                    + actualite["titre"]
                    + " | "
                    + actualite["date"]
                    + " | "
                    + actualite["lien"]
                )

        else:

            lignes.append(
                "Aucune source exploitable trouvee."
            )

        lignes.extend([
            "",
            "### Actions recommandees",
            "",
            "1. Verifier le besoin des clients.",
            "2. Comparer les offres concurrentes.",
            "3. Creer une version simple du produit.",
            "4. Tester le prix avec des clients.",
            "5. Publier uniquement apres validation.",
            ""
        ])

    lignes.extend([
        "## SUIVI DES VENTES",
        "",
        (
            "Aucune connexion automatique "
            "aux ventes n'est configuree."
        ),
        (
            "Les revenus reels ne peuvent pas "
            "etre determines sans donnees de vente."
        ),
        "",
        "## LIMITES DES ANALYSES",
        "",
        (
            "Les articles trouves servent de "
            "pistes de recherche. Ils ne prouvent "
            "pas qu'un produit sera rentable."
        ),
        (
            "Les prix et simulations sont "
            "des hypotheses, pas des donnees "
            "commerciales verifiees."
        ),
        (
            "Aucune vente, publication ou depense "
            "n'est declenchee automatiquement."
        ),
        "",
        "## ETAT DES RECHERCHES",
        ""
    ])

    if erreurs:

        for erreur in erreurs:
            lignes.append("- " + erreur)

    else:

        lignes.append(
            "Toutes les recherches ont ete executees."
        )

    chemin = (
        DOSSIER_RAPPORTS / "rapport.md"
    )

    chemin.write_text(
        "\n".join(lignes) + "\n",
        encoding="utf-8"
    )

    print(
        "Rapport commercial genere :",
        chemin
    )


# ==========================================
# PROGRAMME PRINCIPAL
# ==========================================

def main():

    print("=" * 50)
    print("MONEY AI BUSINESS ULTIMATE")
    print("RECHERCHE COMMERCIALE")
    print("=" * 50)

    produits = charger_catalogue()

    statistiques = analyser_catalogue(
        produits
    )

    exporter_catalogue(produits)

    opportunites = []
    erreurs = []

    for secteur in SECTEURS:

        print(
            "Recherche :",
            secteur["nom"]
        )

        try:

            actualites = rechercher_actualites(
                secteur["recherche"]
            )

        except Exception as erreur:

            actualites = []

            erreurs.append(
                f"{secteur['nom']} : "
                f"recherche indisponible "
                f"({type(erreur).__name__})"
            )

        analyse = analyser_opportunite(
            secteur,
            actualites
        )

        opportunites.append(analyse)

    opportunites.sort(
        key=lambda item: item["score"],
        reverse=True
    )

    generer_rapport(
        statistiques,
        opportunites,
        erreurs
    )

    print("=" * 50)
    print("RAPPORT TERMINE")
    print("=" * 50)


if __name__ == "__main__":
    main()
