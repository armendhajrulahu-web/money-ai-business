import json
import csv
import os

from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo


# ==========================================
# MONEY AI BUSINESS ULTIMATE
# MOTEUR DE RAPPORT QUOTIDIEN
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

CATALOGUE = BASE_DIR / "catalogue" / "produits.json"

DOSSIER_RAPPORTS = BASE_DIR / "rapports"

DOSSIER_RAPPORTS.mkdir(
    parents=True,
    exist_ok=True
)


# ==========================================
# DATE SUISSE
# ==========================================

maintenant = datetime.now(
    ZoneInfo("Europe/Zurich")
)

date_rapport = maintenant.strftime("%d.%m.%Y")

heure_rapport = maintenant.strftime("%H:%M")


# ==========================================
# CHARGEMENT DU CATALOGUE
# ==========================================

def charger_catalogue():

    if not CATALOGUE.exists():

        print("ERREUR : catalogue introuvable")

        raise FileNotFoundError(
            "Le fichier catalogue/produits.json est manquant"
        )

    with open(
        CATALOGUE,
        "r",
        encoding="utf-8"
    ) as fichier:

        produits = json.load(fichier)

    if not isinstance(produits, list):

        raise ValueError(
            "Le catalogue doit contenir une liste de produits"
        )

    return produits


# ==========================================
# ANALYSE DES PRODUITS
# ==========================================

def analyser_produits(produits):

    total = len(produits)

    publies = 0
    brouillons = 0
    idees = 0
    autres = 0

    for produit in produits:

        statut = produit.get(
            "statut",
            "Idée"
        )

        if statut == "Publié":

            publies += 1

        elif statut == "Brouillon":

            brouillons += 1

        elif statut == "Idée":

            idees += 1

        else:

            autres += 1

    return {
        "total": total,
        "publies": publies,
        "brouillons": brouillons,
        "idees": idees,
        "autres": autres
    }


# ==========================================
# EXPORT DU CATALOGUE CSV
# ==========================================

def exporter_catalogue(produits):

    chemin = DOSSIER_RAPPORTS / "catalogue.csv"

    with open(
        chemin,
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
            "Catégorie",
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

    print("Catalogue CSV généré")


# ==========================================
# GENERATION DU RAPPORT
# ==========================================

def generer_rapport(produits, statistiques):

    lignes = []

    lignes.append(
        "# MONEY AI BUSINESS ULTIMATE"
    )

    lignes.append("")

    lignes.append(
        "## RAPPORT QUOTIDIEN"
    )

    lignes.append("")

    lignes.append(
        f"Date : {date_rapport}"
    )

    lignes.append(
        f"Heure suisse : {heure_rapport}"
    )

    lignes.append("")

    lignes.append(
        "## TABLEAU DE BORD"
    )

    lignes.append("")

    lignes.append(
        f"Produits enregistrés : {statistiques['total']}"
    )

    lignes.append(
        f"Produits publiés : {statistiques['publies']}"
    )

    lignes.append(
        f"Brouillons : {statistiques['brouillons']}"
    )

    lignes.append(
        f"Idées : {statistiques['idees']}"
    )

    lignes.append(
        f"Autres statuts : {statistiques['autres']}"
    )

    lignes.append("")

    lignes.append(
        "## CATALOGUE DES PRODUITS"
    )

    lignes.append("")

    for produit in produits:

        nom = produit.get(
            "nom",
            "Sans nom"
        )

        prix = produit.get(
            "prix",
            0
        )

        statut = produit.get(
            "statut",
            "Inconnu"
        )

        lignes.append(
            f"- {nom} | {prix} CHF | {statut}"
        )

    lignes.append("")

    lignes.append(
        "## SUIVI DES VENTES"
    )

    lignes.append("")

    lignes.append(
        "Aucune connexion automatique aux ventes n'est encore configurée."
    )

    lignes.append(
        "Les revenus ne peuvent pas être calculés sans données de ventes réelles."
    )

    lignes.append("")

    lignes.append(
        "## ACTIONS RECOMMANDÉES"
    )

    lignes.append("")

    for produit in produits:

        statut = produit.get(
            "statut",
            "Idée"
        )

        nom = produit.get(
            "nom",
            "Produit"
        )

        if statut != "Publié":

            lignes.append(
                f"- Préparer ou vérifier : {nom}"
            )

    lignes.append("")

    lignes.append(
        "## SÉCURITÉ"
    )

    lignes.append("")

    lignes.append(
        "Aucune vente, publication ou dépense n'est déclenchée par ce programme."
    )

    rapport = "\n".join(lignes)

    chemin = DOSSIER_RAPPORTS / "rapport.md"

    with open(
        chemin,
        "w",
        encoding="utf-8"
    ) as fichier:

        fichier.write(rapport)

    print("Rapport quotidien généré")


# ==========================================
# PROGRAMME PRINCIPAL
# ==========================================

def main():

    print("=" * 45)

    print(
        "MONEY AI BUSINESS ULTIMATE"
    )

    print(
        "DÉMARRAGE DU RAPPORT QUOTIDIEN"
    )

    print("=" * 45)

    produits = charger_catalogue()

    statistiques = analyser_produits(
        produits
    )

    exporter_catalogue(
        produits
    )

    generer_rapport(
        produits,
        statistiques
    )

    print("")

    print(
        "RAPPORT TERMINÉ AVEC SUCCÈS"
    )

    print(
        f"Date : {date_rapport}"
    )

    print(
        f"Produits : {statistiques['total']}"
    )


if __name__ == "__main__":

    main()
