#!/usr/bin/env python3

# MONEY AI BUSINESS ULTIMATE
# SYSTEME MULTI-AGENTS COMMERCIAUX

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

ROOT = Path(__file__).resolve().parent.parent

OUT = ROOT / "rapports"

OUT.mkdir(
    parents=True,
    exist_ok=True
)

NOW = datetime.now(
    ZoneInfo("Europe/Zurich")
)


# ==========================================
# EXCLUSION DU TRANSPORT
# ==========================================

EXCLUS = (
    "transport",
    "logistique",
    "logistics",
    "chauffeur",
    "trucking",
    "freight",
    "livraison",
    "camion",
    "shipping",
    "delivery"
)


# ==========================================
# OPPORTUNITES COMMERCIALES
# ==========================================

# Les prix et couts sont des hypotheses
# commerciales a verifier.

OFFRES = [
    {
        "nom": "Automatisation de demandes clients",
        "query": (
            "automatisation IA service client "
            "petites entreprises"
        ),
        "mots": [
            "automatisation",
            "ia",
            "client",
            "entreprise",
            "automation",
            "chatbot"
        ],
        "offre": (
            "Installation pilote de tri des "
            "demandes avec validation humaine"
        ),
        "cible": "Commerces et prestataires",
        "prix": 199,
        "cout": 30,
        "variable": 15,
        "validation": (
            "Interroger 5 professionnels sur "
            "le temps consacre aux demandes."
        )
    },
    {
        "nom": "Tableau de bord budget personnel",
        "query": (
            "budget familial depenses "
            "economies application suisse"
        ),
        "mots": [
            "budget",
            "depenses",
            "economie",
            "application",
            "finance",
            "familial"
        ],
        "offre": (
            "Tableau de budget personnalisable "
            "sans donnees bancaires"
        ),
        "cible": "Particuliers",
        "prix": 14.90,
        "cout": 10,
        "variable": 2,
        "validation": (
            "Faire tester une maquette "
            "a 5 foyers volontaires."
        )
    },
    {
        "nom": "Site vitrine simple",
        "query": (
            "petite entreprise site internet "
            "presence en ligne besoin"
        ),
        "mots": [
            "site",
            "internet",
            "entreprise",
            "web",
            "digital",
            "presence"
        ],
        "offre": (
            "Site vitrine une page avec "
            "formulaire de contact"
        ),
        "cible": "Artisans et independants",
        "prix": 299,
        "cout": 40,
        "variable": 15,
        "validation": (
            "Verifier les besoins de 5 "
            "commerces sans site a jour."
        )
    },
    {
        "nom": (
            "Outil de suivi de candidatures "
            "locatives"
        ),
        "query": (
            "recherche logement location "
            "dossier candidature suisse"
        ),
        "mots": [
            "logement",
            "location",
            "candidature",
            "appartement",
            "immobilier",
            "loyer"
        ],
        "offre": (
            "Organisateur local de visites "
            "et candidatures"
        ),
        "cible": (
            "Personnes en recherche de logement"
        ),
        "prix": 9.90,
        "cout": 10,
        "variable": 1,
        "validation": (
            "Interroger 5 personnes en "
            "recherche de logement."
        )
    },
    {
        "nom": (
            "Modeles de contenus pour "
            "petits commerces"
        ),
        "query": (
            "marketing local reseaux sociaux "
            "commerce creation contenu"
        ),
        "mots": [
            "marketing",
            "commerce",
            "contenu",
            "social",
            "publicite",
            "communication"
        ],
        "offre": (
            "Calendrier de publications "
            "modifiable pour commerces"
        ),
        "cible": "Petits commerces",
        "prix": 29.90,
        "cout": 20,
        "variable": 3,
        "validation": (
            "Faire evaluer trois exemples "
            "a 5 commercants."
        )
    },
    {
        "nom": "Formation IA pour debutants",
        "query": (
            "formation intelligence artificielle "
            "debutants suisse besoin"
        ),
        "mots": [
            "formation",
            "intelligence artificielle",
            "ia",
            "debutant",
            "apprentissage",
            "cours"
        ],
        "offre": (
            "Atelier de decouverte IA "
            "et protection des donnees"
        ),
        "cible": "Adultes debutants",
        "prix": 39,
        "cout": 15,
        "variable": 4,
        "validation": (
            "Verifier la demande par "
            "5 entretiens et une seance pilote."
        )
    }
]


# ==========================================
# OUTILS DE FILTRAGE
# ==========================================

def norm(texte):

    texte = unicodedata.normalize(
        "NFKD",
        str(texte).casefold()
    )

    return "".join(
        caractere
        for caractere in texte
        if not unicodedata.combining(caractere)
    )


def has(texte, terme):

    expression = (
        r"(?<!\w)"
        + re.escape(norm(terme))
        + r"(?!\w)"
    )

    return re.search(
        expression,
        norm(texte)
    ) is not None


# ==========================================
# AGENT 1 : RECHERCHE D'OPPORTUNITES
# ==========================================

def agent_opportunites(offre):

    recherche = (
        offre["query"] + " when:30d"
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
        timeout=12
    ) as reponse:

        contenu = reponse.read(1000001)

    if len(contenu) > 1000000:

        raise ValueError(
            "Flux RSS trop volumineux"
        )

    racine = ET.fromstring(contenu)

    resultats = []
    deja_vus = set()

    for item in racine.findall(".//item"):

        titre = (
            item.findtext("title") or ""
        ).strip()

        lien = (
            item.findtext("link") or ""
        ).strip()

        if not titre or not lien:
            continue

        if not lien.startswith("https://"):
            continue

        if any(
            has(titre, mot)
            for mot in EXCLUS
        ):
            continue

        try:

            date_article = parsedate_to_datetime(
                item.findtext("pubDate") or ""
            )

            if date_article.tzinfo is None:

                date_article = date_article.replace(
                    tzinfo=timezone.utc
                )

            age = (
                NOW.astimezone(timezone.utc)
                - date_article.astimezone(timezone.utc)
            )

            if age > timedelta(days=30):
                continue

            if age < timedelta(hours=-24):
                continue

        except (
            TypeError,
            ValueError,
            OverflowError
        ):
            continue

        pertinence = sum(
            has(titre, mot)
            for mot in offre["mots"]
        )

        if not pertinence:
            continue

        identifiant = norm(titre)

        if identifiant in deja_vus:
            continue

        deja_vus.add(identifiant)

        resultats.append({
            "titre": titre,
            "url": lien,
            "date": date_article.strftime(
                "%d.%m.%Y"
            ),
            "pertinence": pertinence
        })

    resultats.sort(
        key=lambda article: article["pertinence"],
        reverse=True
    )

    return resultats[:3]


# ==========================================
# AGENT 2 : ANALYSE COMMERCIALE
# ==========================================

def agent_analyse(offre, articles):

    indice_veille = min(
        100,
        len(articles) * 20
        + sum(
            article["pertinence"]
            for article in articles
        ) * 5
    )

    simulations = []

    for ventes in [0, 3, 10]:

        chiffre_affaires = (
            ventes * offre["prix"]
        )

        solde = (
            ventes
            * (
                offre["prix"]
                - offre["variable"]
            )
            - offre["cout"]
        )

        simulations.append({
            "ventes": ventes,
            "ca": round(
                chiffre_affaires,
                2
            ),
            "solde_hypothetique": round(
                solde,
                2
            )
        })

    return {
        "sources": len(articles),
        "indice_veille": indice_veille,
        "simulations": simulations
    }


# ==========================================
# AGENT 3 : PREPARATION DES PRODUITS
# ==========================================

def agent_produits(offre):

    description = (
        "Proposition de test pour "
        + offre["cible"].lower()
        + " : "
        + offre["offre"].lower()
        + ". Fonctionnalites et conditions "
        + "a definir avec les utilisateurs."
    )

    return {
        "titre": offre["offre"],
        "public": offre["cible"],
        "prix_test_chf": offre["prix"],
        "description": description,
        "action": offre["validation"],
        "statut": "Brouillon - non publie"
    }


# ==========================================
# SECURISATION DU TEXTE
# ==========================================

def safe(texte):

    return (
        str(texte)
        .replace("\n", " ")
        .replace("\r", " ")
        .replace("|", "\\|")
        .replace("[", "(")
        .replace("]", ")")
    )


# ==========================================
# AGENT 4 : RAPPORT COMMERCIAL
# ==========================================

def agent_rapport(resultats, erreurs):

    resultats.sort(
        key=lambda resultat: (
            resultat["analyse"]["indice_veille"]
        ),
        reverse=True
    )

    lignes = [
        "# MONEY AI BUSINESS - RAPPORT MULTI-AGENTS",
        "",
        f"Date : {NOW:%d.%m.%Y}",
        f"Heure suisse : {NOW:%H:%M}",
        "",
        "## SYNTHESE",
        "",
        f"Pistes examinees : {len(resultats)}",
        "",
        (
            "Le classement repose sur "
            "les signaux de veille, "
            "pas sur la rentabilite."
        ),
        "",
        "## OPPORTUNITES COMMERCIALES",
        ""
    ]

    for numero, resultat in enumerate(
        resultats,
        start=1
    ):

        offre = resultat["offre"]
        analyse = resultat["analyse"]
        produit = resultat["produit"]

        lignes.extend([
            (
                f"### {numero}. "
                f"{safe(offre['nom'])}"
            ),
            "",
            f"Offre : {safe(produit['titre'])}",
            f"Clients : {safe(produit['public'])}",
            (
                "Prix de test : "
                f"{produit['prix_test_chf']:.2f} CHF"
            ),
            (
                "Sources recentes : "
                f"{analyse['sources']}"
            ),
            (
                "Indice de veille : "
                f"{analyse['indice_veille']}/100"
            ),
            "",
            "### DESCRIPTION COMMERCIALE",
            "",
            safe(produit["description"]),
            "",
            "### SIMULATIONS FINANCIERES",
            ""
        ])

        for simulation in analyse["simulations"]:

            lignes.extend([
                (
                    "Ventes supposees : "
                    f"{simulation['ventes']}"
                ),
                (
                    "Chiffre d'affaires hypothetique : "
                    f"{simulation['ca']:.2f} CHF"
                ),
                (
                    "Solde apres couts supposes : "
                    f"{simulation['solde_hypothetique']:.2f} CHF"
                ),
                ""
            ])

        lignes.extend([
            (
                "Les montants ne sont pas "
                "des benefices previsionnels."
            ),
            "",
            "### SOURCES A VERIFIER",
            ""
        ])

        if resultat["articles"]:

            for article in resultat["articles"]:

                lignes.append(
                    f"- {article['date']} : "
                    f"{safe(article['titre'])} | "
                    f"{article['url']}"
                )

        else:

            lignes.append(
                "Aucune source recente pertinente."
            )

        lignes.extend([
            "",
            "### PROCHAINE ACTION",
            "",
            safe(produit["action"]),
            "",
            (
                "Comparer trois concurrents "
                "et tester le produit "
                "aupres de clients potentiels."
            ),
            ""
        ])

    lignes.extend([
        "## ETAT DES RECHERCHES",
        ""
    ])

    if erreurs:

        for erreur in erreurs:

            lignes.append(
                "- " + safe(erreur)
            )

    else:

        lignes.append(
            "Aucun incident de recherche signale."
        )

    lignes.extend([
        "",
        "## SECURITE ET LIMITES",
        "",
        (
            "- Aucune vente, publication "
            "ou depense automatique."
        ),
        (
            "- Les recherches reposent "
            "sur des titres RSS."
        ),
        (
            "- Les prix et les couts "
            "sont des hypotheses."
        ),
        (
            "- Les revenus reels "
            "ne sont pas connectes."
        ),
        (
            "- Le transport est exclu."
        ),
        ""
    ])

    # Enregistrement du rapport

    chemin = OUT / "rapport.md"

    chemin.write_text(
        "\n".join(lignes),
        encoding="utf-8"
    )

    # Enregistrement des offres

    offres_preparees = [
        resultat["produit"]
        for resultat in resultats
    ]

    with (
        OUT / "offres_a_valider.json"
    ).open(
        "w",
        encoding="utf-8"
    ) as fichier:

        json.dump(
            offres_preparees,
            fichier,
            ensure_ascii=False,
            indent=2
        )

    # Enregistrement CSV

    with (
        OUT / "opportunites.csv"
    ).open(
        "w",
        encoding="utf-8-sig",
        newline=""
    ) as fichier:

        writer = csv.writer(
            fichier,
            delimiter=";"
        )

        writer.writerow([
            "Secteur",
            "Offre",
            "Prix test CHF",
            "Articles retenus",
            "Action"
        ])

        for resultat in resultats:

            writer.writerow([
                resultat["offre"]["nom"],
                resultat["produit"]["titre"],
                resultat["produit"]["prix_test_chf"],
                resultat["analyse"]["sources"],
                resultat["produit"]["action"]
            ])

    print(
        "Rapport genere :",
        chemin
    )


# ==========================================
# PROGRAMME PRINCIPAL
# ==========================================

def main():

    print("=" * 50)

    print(
        "MONEY AI BUSINESS ULTIMATE"
    )

    print(
        "DEMARRAGE DES QUATRE AGENTS"
    )

    print("=" * 50)

    resultats = []
    erreurs = []

    for offre in OFFRES:

        print(
            "Recherche :",
            offre["nom"]
        )

        try:

            articles = agent_opportunites(
                offre
            )

        except Exception as erreur:

            articles = []

            erreurs.append(
                f"{offre['nom']} : "
                f"veille indisponible "
                f"({type(erreur).__name__})"
            )

        analyse = agent_analyse(
            offre,
            articles
        )

        produit = agent_produits(
            offre
        )

        resultats.append({
            "offre": offre,
            "articles": articles,
            "analyse": analyse,
            "produit": produit
        })

    agent_rapport(
        resultats,
        erreurs
    )

    print("=" * 50)

    print(
        "TRAVAIL DES AGENTS TERMINE"
    )

    print("=" * 50)


if __name__ == "__main__":
    main()
