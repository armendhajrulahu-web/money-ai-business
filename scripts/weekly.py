#!/usr/bin/env python3
# MONEY AI BUSINESS ULTIMATE V3 PRO
# Python 3.12 - Bibliotheque standard uniquement

import csv
import json
import re
import unicodedata
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from zoneinfo import ZoneInfo


# ==========================================
# CONFIGURATION
# ==========================================

BASE = Path(__file__).resolve().parent.parent

CATALOGUE = BASE / "catalogue" / "produits.json"

RAPPORTS = BASE / "rapports"

RAPPORTS.mkdir(
    parents=True,
    exist_ok=True
)

NOW = datetime.now(
    ZoneInfo("Europe/Zurich")
)

MAX_AGE_DAYS = 30
MAX_RESULTS = 3
TIMEOUT = 12


# ==========================================
# SECTEURS COMMERCIAUX
# ==========================================

# Les prix et couts sont des hypotheses.
# Ils ne constituent pas des donnees
# commerciales verifiees.

SECTEURS = [
    {
        "nom": "Modeles de gestion pour independants",
        "query": (
            "facturation devis micro entreprise "
            "modele logiciel"
        ),
        "mots": [
            "facturation",
            "devis",
            "independant",
            "entreprise",
            "invoice",
            "billing",
            "freelance"
        ],
        "offre": (
            "Pack de devis et factures "
            "personnalisables"
        ),
        "client": (
            "Independants et microentreprises"
        ),
        "prix": 19.90,
        "fixe": 15,
        "variable": 2,
        "temps": 6,
        "action": (
            "Interroger 5 independants sur "
            "leur methode de facturation."
        )
    },
    {
        "nom": (
            "Automatisation IA pour "
            "petites entreprises"
        ),
        "query": (
            "automatisation intelligence "
            "artificielle PME service client"
        ),
        "mots": [
            "automatisation",
            "intelligence artificielle",
            "pme",
            "service client",
            "automation",
            "small business",
            "workflow",
            "ai agent"
        ],
        "offre": (
            "Configuration d'un assistant FAQ "
            "sur documents approuves"
        ),
        "client": (
            "Petites entreprises avec "
            "demandes repetitives"
        ),
        "prix": 149,
        "fixe": 30,
        "variable": 20,
        "temps": 12,
        "action": (
            "Faire une demonstration sans "
            "donnees confidentielles."
        )
    },
    {
        "nom": "Organisation personnelle numerique",
        "query": (
            "application organisation budget "
            "famille productivite"
        ),
        "mots": [
            "organisation",
            "budget",
            "famille",
            "productivite",
            "planner",
            "personal finance",
            "productivity"
        ],
        "offre": (
            "Kit de budget et planification "
            "personnelle"
        ),
        "client": (
            "Particuliers souhaitant "
            "organiser leurs depenses"
        ),
        "prix": 14.90,
        "fixe": 10,
        "variable": 2,
        "temps": 5,
        "action": (
            "Faire tester le modele a "
            "5 utilisateurs volontaires."
        )
    },
    {
        "nom": "Modeles de contenus pour commerces",
        "query": (
            "marketing local petits commerces "
            "reseaux sociaux contenus"
        ),
        "mots": [
            "marketing",
            "commerce",
            "reseaux sociaux",
            "social media",
            "local business",
            "content",
            "boutique"
        ],
        "offre": (
            "Pack de calendriers de publications "
            "et visuels modifiables"
        ),
        "client": (
            "Commerces locaux et artisans"
        ),
        "prix": 29.90,
        "fixe": 20,
        "variable": 4,
        "temps": 8,
        "action": (
            "Demander a 5 commerces quels "
            "contenus leur manquent."
        )
    },
    {
        "nom": "Tableaux de bord simples pour PME",
        "query": (
            "tableau de bord excel gestion "
            "tresorerie petite entreprise"
        ),
        "mots": [
            "tableau de bord",
            "excel",
            "tresorerie",
            "pme",
            "dashboard",
            "cash flow",
            "spreadsheet"
        ],
        "offre": (
            "Tableau de bord de tresorerie "
            "sans connexion bancaire"
        ),
        "client": (
            "Petites entreprises sans "
            "outil de suivi"
        ),
        "prix": 39.90,
        "fixe": 10,
        "variable": 3,
        "temps": 10,
        "action": (
            "Tester les formules sur un "
            "jeu de donnees fictif."
        )
    },
    {
        "nom": "Produits educatifs numeriques",
        "query": (
            "ressources pedagogiques fiches "
            "revision produits numeriques"
        ),
        "mots": [
            "education",
            "pedagogique",
            "revision",
            "learning",
            "study",
            "teacher",
            "formation"
        ],
        "offre": (
            "Pack original de fiches "
            "et exercices pratiques"
        ),
        "client": (
            "Adultes en autoformation"
        ),
        "prix": 12.90,
        "fixe": 10,
        "variable": 2,
        "temps": 7,
        "action": (
            "Verifier les besoins et "
            "les droits d'auteur."
        )
    }
]


# ==========================================
# EXCLUSION DU TRANSPORT
# ==========================================

EXCLUS = [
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
    "delivery",
    "camion",
    "fleet",
    "supply chain"
]


def normaliser(texte):

    texte = unicodedata.normalize(
        "NFKD",
        str(texte).casefold()
    )

    return "".join(
        caractere
        for caractere in texte
        if not unicodedata.combining(caractere)
    )


def contient(texte, mot):

    expression = (
        r"(?<!\w)"
        + re.escape(normaliser(mot))
        + r"(?!\w)"
    )

    return re.search(
        expression,
        normaliser(texte)
    ) is not None


def exclu(texte):

    return any(
        contient(texte, mot)
        for mot in EXCLUS
    )


# ==========================================
# CHARGEMENT DU CATALOGUE
# ==========================================

def charger_catalogue():

    if not CATALOGUE.exists():

        raise FileNotFoundError(
            f"Catalogue manquant : {CATALOGUE}"
        )

    with CATALOGUE.open(
        encoding="utf-8"
    ) as fichier:

        produits = json.load(fichier)

    if not isinstance(produits, list):

        raise ValueError(
            "Le catalogue doit contenir une liste"
        )

    if any(
        not isinstance(produit, dict)
        for produit in produits
    ):

        raise ValueError(
            "Chaque produit doit etre un objet"
        )

    return produits


# ==========================================
# STATISTIQUES DU CATALOGUE
# ==========================================

def statistiques(produits):

    resultat = {
        "publies": 0,
        "brouillons": 0,
        "idees": 0,
        "autres": 0
    }

    for produit in produits:

        statut = normaliser(
            produit.get("statut", "idee")
        )

        if statut == "publie":

            resultat["publies"] += 1

        elif statut == "brouillon":

            resultat["brouillons"] += 1

        elif statut == "idee":

            resultat["idees"] += 1

        else:

            resultat["autres"] += 1

    resultat["total"] = len(produits)

    return resultat


# ==========================================
# EXPORT DU CATALOGUE
# ==========================================

def exporter_catalogue(produits):

    chemin = RAPPORTS / "catalogue.csv"

    with chemin.open(
        "w",
        encoding="utf-8-sig",
        newline=""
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

    print("Catalogue CSV genere")


# ==========================================
# RECHERCHE INTERNET
# ==========================================

def rechercher_actualites(secteur):

    recherche = (
        secteur["query"] + " when:30d"
    )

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
        timeout=TIMEOUT
    ) as reponse:

        contenu = reponse.read(1_000_001)

    if len(contenu) > 1_000_000:

        raise ValueError(
            "Flux RSS trop volumineux"
        )

    racine = ET.fromstring(contenu)

    candidats = []
    deja_vus = set()

    for item in racine.findall(".//item"):

        titre = (
            item.findtext("title") or ""
        ).strip()

        lien = (
            item.findtext("link") or ""
        ).strip()

        date_publication = (
            item.findtext("pubDate") or ""
        ).strip()

        source = (
            item.findtext("source")
            or "Source non precisee"
        ).strip()

        if not titre or not lien:
            continue

        if exclu(titre):
            continue

        if urllib.parse.urlparse(
            lien
        ).scheme != "https":
            continue

        try:

            date_article = parsedate_to_datetime(
                date_publication
            )

            if date_article.tzinfo is None:

                date_article = (
                    date_article.replace(
                        tzinfo=timezone.utc
                    )
                )

            age = (
                NOW.astimezone(timezone.utc)
                - date_article.astimezone(timezone.utc)
            )

            if age < timedelta(hours=-24):
                continue

            if age > timedelta(
                days=MAX_AGE_DAYS
            ):
                continue

        except (
            ValueError,
            TypeError,
            OverflowError
        ):
            continue

        pertinence = sum(
            1
            for mot in secteur["mots"]
            if contient(titre, mot)
        )

        if pertinence < 1:
            continue

        identifiant = normaliser(
            titre.split(" - ")[0]
        )

        if identifiant in deja_vus:
            continue

        deja_vus.add(identifiant)

        candidats.append({
            "titre": titre,
            "lien": lien,
            "date": date_article.strftime(
                "%d.%m.%Y"
            ),
            "source": source,
            "pertinence": pertinence
        })

    candidats.sort(
        key=lambda article: (
            -article["pertinence"],
            article["date"]
        )
    )

    return candidats[:MAX_RESULTS]


# ==========================================
# SIMULATIONS FINANCIERES
# ==========================================

def scenarios(secteur):

    prix = secteur["prix"]
    cout_fixe = secteur["fixe"]
    cout_variable = secteur["variable"]

    resultats = []

    for ventes in [0, 3, 10]:

        chiffre_affaires = (
            ventes * prix
        )

        solde = (
            ventes * (prix - cout_variable)
            - cout_fixe
        )

        resultats.append({
            "ventes": ventes,
            "ca": round(chiffre_affaires, 2),
            "solde": round(solde, 2)
        })

    return resultats


# ==========================================
# SECURISATION DU TEXTE MARKDOWN
# ==========================================

def texte_markdown(texte):

    return (
        str(texte)
        .replace("\n", " ")
        .replace("\r", " ")
        .replace("|", "\\|")
    )


# ==========================================
# GENERATION DU RAPPORT
# ==========================================

def generer_rapport(
    produits,
    analyses,
    erreurs
):

    stats = statistiques(produits)

    lignes = [
        "# MONEY AI BUSINESS ULTIMATE V3 PRO",
        "",
        "## RAPPORT COMMERCIAL QUOTIDIEN",
        "",
        f"Date : {NOW:%d.%m.%Y}",
        f"Heure suisse : {NOW:%H:%M}",
        "",
        "## TABLEAU DE BORD",
        "",
        f"Produits enregistres : {stats['total']}",
        f"Produits publies : {stats['publies']}",
        f"Brouillons : {stats['brouillons']}",
        f"Idees : {stats['idees']}",
        f"Autres statuts : {stats['autres']}",
        "",
        "## RECHERCHE COMMERCIALE",
        "",
        (
            "Classement selon les titres recents "
            "et pertinents trouves."
        ),
        (
            "Ce classement ne mesure pas "
            "la rentabilite."
        ),
        ""
    ]

    analyses.sort(
        key=lambda secteur: (
            len(secteur["articles"]),
            sum(
                article["pertinence"]
                for article in secteur["articles"]
            )
        ),
        reverse=True
    )

    for numero, secteur in enumerate(
        analyses,
        start=1
    ):

        articles = secteur["articles"]

        lignes.extend([
            f"### {numero}. {secteur['nom']}",
            "",
            (
                "Produit envisage : "
                f"{secteur['offre']}"
            ),
            (
                "Clients potentiels : "
                f"{secteur['client']}"
            ),
            (
                "Prix indicatif : "
                f"{secteur['prix']:.2f} CHF"
            ),
            (
                "Budget fixe suppose : "
                f"{secteur['fixe']:.2f} CHF"
            ),
            (
                "Cout variable suppose par vente : "
                f"{secteur['variable']:.2f} CHF"
            ),
            (
                "Temps initial estime : "
                f"{secteur['temps']} heures"
            ),
            (
                "Articles pertinents trouves : "
                f"{len(articles)}"
            ),
            "",
            "#### SIMULATIONS DE REVENUS",
            "",
            (
                "Les chiffres suivants sont "
                "des hypotheses illustratives."
            ),
            ""
        ])

        for scenario in scenarios(secteur):

            lignes.extend([
                (
                    f"Ventes supposees : "
                    f"{scenario['ventes']}"
                ),
                (
                    "Chiffre d'affaires hypothetique : "
                    f"{scenario['ca']:.2f} CHF"
                ),
                (
                    "Solde apres couts supposes : "
                    f"{scenario['solde']:.2f} CHF"
                ),
                ""
            ])

        lignes.extend([
            (
                "Le solde n'est pas un benefice "
                "previsionnel. Il ne tient pas "
                "compte de toutes les charges, "
                "taxes, commissions et du temps "
                "de travail."
            ),
            "",
            "#### SOURCES RECENTES",
            ""
        ])

        if articles:

            for article in articles:

                titre = texte_markdown(
                    article["titre"]
                )

                source = texte_markdown(
                    article["source"]
                )

                date = article["date"]
                lien = article["lien"]

                lignes.append(
                    f"- {date} | {source} | "
                    f"{lien}"
                )

        else:

            lignes.append(
                "Aucune source recente et "
                "pertinente retenue."
            )

        lignes.extend([
            "",
            (
                "Ces titres ne prouvent pas "
                "qu'une demande commerciale existe."
            ),
            "",
            "#### ACTIONS RECOMMANDEES",
            "",
            f"1. {secteur['action']}",
            (
                "2. Identifier trois concurrents "
                "et comparer leurs prix."
            ),
            (
                "3. Presenter une maquette "
                "a cinq clients potentiels."
            ),
            (
                "4. Noter les retours et "
                "les objections des clients."
            ),
            (
                "5. Verifier les obligations "
                "avant toute commercialisation."
            ),
            ""
        ])

    lignes.extend([
        "## PLAN D'ACTION PRIORITAIRE",
        "",
        (
            "1. Selectionner une seule "
            "opportunite a tester."
        ),
        (
            "2. Verifier que les clients "
            "rencontrent reellement le probleme."
        ),
        (
            "3. Construire une premiere "
            "version simple."
        ),
        (
            "4. Faire tester le produit "
            "avant de le vendre."
        ),
        (
            "5. Mesurer les ventes reelles "
            "apres lancement."
        ),
        "",
        "## SUIVI DES VENTES",
        "",
        (
            "Aucune connexion automatique "
            "aux ventes n'est configuree."
        ),
        (
            "Les revenus reels ne peuvent "
            "pas etre calcules."
        ),
        "",
        "## ETAT DES RECHERCHES",
        ""
    ])

    if erreurs:

        for erreur in erreurs:

            lignes.append(
                "- " + texte_markdown(erreur)
            )

    else:

        lignes.append(
            "Toutes les recherches ont ete "
            "executees sans erreur signalee."
        )

    lignes.extend([
        "",
        "## SECURITE ET LIMITES",
        "",
        (
            "- Aucune vente, publication ou "
            "depense n'est declenchee."
        ),
        (
            "- Les prix et les couts "
            "sont des hypotheses."
        ),
        (
            "- Les recherches reposent sur "
            "des titres de flux RSS."
        ),
        (
            "- Le contenu integral des articles "
            "n'est pas verifie automatiquement."
        ),
        (
            "- Les revenus ne sont "
            "jamais garantis."
        ),
        (
            "- Le transport est exclu "
            "des propositions."
        ),
        ""
    ])

    chemin = RAPPORTS / "rapport.md"

    chemin.write_text(
        "\n".join(lignes),
        encoding="utf-8"
    )

    print(
        "Rapport commercial genere :",
        chemin
    )


# ==========================================
# EXPORT DES OPPORTUNITES
# ==========================================

def exporter_opportunites(analyses):

    chemin = (
        RAPPORTS / "opportunites.csv"
    )

    with chemin.open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as fichier:

        writer = csv.writer(
            fichier,
         
