#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
MONEY AI BUSINESS V3.2 CORRIGE

Generation automatique de produits Excel.
Optimisation pour telephone Android.

Budget : 0 CHF
Aucune vente automatique.
"""

from pathlib import Path
from datetime import datetime, timezone

from openpyxl import Workbook
from openpyxl.styles import (
    Font,
    PatternFill,
    Alignment,
)
from openpyxl.chart import BarChart, Reference
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule


# ==========================================
# CONFIGURATION
# ==========================================

VERSION = "MONEY AI BUSINESS V3.2"

DOSSIER = Path("produits")

FICHIER = "inventaire-maison-pro-mobile-v32.xlsx"

COULEUR_TITRE = "17344C"
COULEUR_ENTETE = "087E8B"
COULEUR_SAISIE = "EAF5FF"
COULEUR_ALERTE = "FFE3C2"


CATEGORIES = [
    "Electronique",
    "Mobilier",
    "Electromenager",
    "Vetements",
    "Bijoux",
    "Loisirs",
    "Outils",
    "Autre",
]

PIECES = [
    "Salon",
    "Cuisine",
    "Chambre",
    "Bureau",
    "Salle de bains",
    "Cave",
    "Garage",
    "Autre",
]

ETATS = [
    "Excellent",
    "Bon",
    "A reparer",
    "A remplacer",
]


# ==========================================
# CREATION EXCEL
# ==========================================

def creer_excel(chemin):

    wb = Workbook()

    saisie = wb.active
    saisie.title = "Saisie mobile"

    resume = wb.create_sheet("Resume mobile")
    guide = wb.create_sheet("Guide")

    for feuille in wb:
        feuille.sheet_view.showGridLines = False
        feuille.sheet_view.zoomScale = 90

    # ======================================
    # SAISIE MOBILE
    # ======================================

    saisie.merge_cells("A1:E2")

    titre = saisie["A1"]
    titre.value = "INVENTAIRE MAISON PRO"

    titre.font = Font(
        size=15,
        bold=True,
        color="FFFFFF",
    )

    titre.fill = PatternFill(
        fill_type="solid",
        fgColor=COULEUR_TITRE,
    )

    titre.alignment = Alignment(
        vertical="center",
    )

    saisie.merge_cells("A3:E3")

    saisie["A3"] = (
        "Remplir les cellules bleues. "
        "Total automatique."
    )

    saisie["A3"].font = Font(
        italic=True,
        size=10,
    )

    colonnes = [
        "Objet",
        "Piece",
        "Qte",
        "Prix CHF",
        "Total CHF",
        "Categorie",
        "Etat",
        "Date achat",
        "Reference",
        "Notes",
        "Alerte",
    ]

    largeurs = [
        23, 16, 9, 14, 16, 19,
        17, 15, 20, 25, 19,
    ]

    for numero, nom in enumerate(
        colonnes,
        start=1,
    ):

        cellule = saisie.cell(
            row=5,
            column=numero,
            value=nom,
        )

        cellule.fill = PatternFill(
            fill_type="solid",
            fgColor=COULEUR_ENTETE,
        )

        cellule.font = Font(
            bold=True,
            color="FFFFFF",
        )

        cellule.alignment = Alignment(
            wrap_text=True,
            vertical="center",
        )

        lettre = cellule.column_letter

        saisie.column_dimensions[
            lettre
        ].width = largeurs[numero - 1]

    saisie.row_dimensions[5].height = 36

    saisie.freeze_panes = "A6"
    saisie.auto_filter.ref = "A5:K205"

    # ======================================
    # 200 LIGNES
    # ======================================

    for ligne in range(6, 206):

        saisie.row_dimensions[
            ligne
        ].height = 27

        for colonne in range(1, 12):

            cellule = saisie.cell(
                row=ligne,
                column=colonne,
            )

            if colonne not in (5, 11):

                cellule.fill = PatternFill(
                    fill_type="solid",
                    fgColor=COULEUR_SAISIE,
                )

            cellule.font = Font(
                size=11,
                color="17344C",
            )

            cellule.alignment = Alignment(
                vertical="center",
            )

        # Calcul automatique

        saisie.cell(
            row=ligne,
            column=5,
            value=(
                f'=IF(OR(A{ligne}="",'
                f'C{ligne}="",D{ligne}=""),'
                f'"",IF(OR(C{ligne}<0,'
                f'D{ligne}<0),"",'
                f'C{ligne}*D{ligne}))'
            ),
        )

        # Alertes

        saisie.cell(
            row=ligne,
            column=11,
            value=(
                f'=IF(A{ligne}="","",'
                f'IF(OR(C{ligne}="",'
                f'D{ligne}="",'
                f'C{ligne}<0,'
                f'D{ligne}<0),'
                f'"A completer",'
                f'IF(G{ligne}="A reparer",'
                f'"Reparation",'
                f'IF(G{ligne}="A remplacer",'
                f'"Remplacement","OK"))))'
            ),
        )

        for colonne in (4, 5):

            saisie.cell(
                row=ligne,
                column=colonne,
            ).number_format = '#,##0.00 "CHF"'

        saisie.cell(
            row=ligne,
            column=8,
        ).number_format = "DD.MM.YYYY"

    # ======================================
    # LISTES DEROULANTES
    # ======================================

    listes = [
        ("B", PIECES),
        ("F", CATEGORIES),
        ("G", ETATS),
    ]

    for colonne, valeurs in listes:

        formule = '"' + ",".join(valeurs) + '"'

        validation = DataValidation(
            type="list",
            formula1=formule,
            allow_blank=True,
        )

        validation.showErrorMessage = True

        saisie.add_data_validation(
            validation
        )

        validation.add(
            f"{colonne}6:{colonne}205"
        )

    # ======================================
    # VALIDATION DES NOMBRES
    # ======================================

    for colonne in ("C", "D"):

        validation = DataValidation(
            type="decimal",
            operator="greaterThanOrEqual",
            formula1="0",
            allow_blank=True,
        )

        validation.showErrorMessage = True

        saisie.add_data_validation(
            validation
        )

        validation.add(
            f"{colonne}6:{colonne}205"
        )

    # ======================================
    # ALERTES VISUELLES
    # ======================================

    saisie.conditional_formatting.add(
        "K6:K205",
        FormulaRule(
            formula=[
                'AND($A6<>"",$K6<>"OK")'
            ],
            fill=PatternFill(
                fill_type="solid",
                fgColor=COULEUR_ALERTE,
            ),
        ),
    )

    # ======================================
    # TABLEAU DE BORD
    # ======================================

    resume.merge_cells("A1:C2")

    resume["A1"] = "MON INVENTAIRE"

    resume["A1"].font = Font(
        size=16,
        bold=True,
        color="FFFFFF",
    )

    resume["A1"].fill = PatternFill(
        fill_type="solid",
        fgColor=COULEUR_TITRE,
    )

    resume.column_dimensions["A"].width = 23
    resume.column_dimensions["B"].width = 19
    resume.column_dimensions["C"].width = 14

    indicateurs = [
        (
            "Objets saisis",
            "=COUNTA('Saisie mobile'!A6:A205)",
        ),
        (
            "Quantite totale",
            "=SUM('Saisie mobile'!C6:C205)",
        ),
        (
            "Valeur CHF",
            "=SUM('Saisie mobile'!E6:E205)",
        ),
        (
            "Alertes",
            (
                '=COUNTIF('
                "'Saisie mobile'!K6:K205,"
                '"A completer")'
                '+COUNTIF('
                "'Saisie mobile'!K6:K205,"
                '"Reparation")'
                '+COUNTIF('
                "'Saisie mobile'!K6:K205,"
                '"Remplacement")'
            ),
        ),
    ]

    for ligne, (nom, formule) in enumerate(
        indicateurs,
        start=4,
    ):

        resume.cell(
            row=ligne,
            column=1,
            value=nom,
        )

        resume.cell(
            row=ligne,
            column=2,
            value=formule,
        )

        resume.cell(
            row=ligne,
            column=1,
        ).font = Font(
            bold=True,
            size=12,
        )

        resume.cell(
            row=ligne,
            column=2,
        ).font = Font(
            bold=True,
            size=15,
            color=COULEUR_ENTETE,
        )

        resume.row_dimensions[
            ligne
        ].height = 28

    resume["B6"].number_format = (
        '#,##0.00 "CHF"'
    )

    # ======================================
    # CATEGORIES
    # ======================================

    resume["A10"] = "Categorie"
    resume["B10"] = "Valeur CHF"

    for cellule in ("A10", "B10"):

        resume[cellule].fill = PatternFill(
            fill_type="solid",
            fgColor=COULEUR_ENTETE,
        )

        resume[cellule].font = Font(
            bold=True,
            color="FFFFFF",
        )

    for ligne, categorie in enumerate(
        CATEGORIES,
        start=11,
    ):

        resume.cell(
            row=ligne,
            column=1,
            value=categorie,
        )

        resume.cell(
            row=ligne,
            column=2,
            value=(
                "=SUMIF("
                "'Saisie mobile'!F$6:F$205,"
                f"A{ligne},"
                "'Saisie mobile'!E$6:E$205)"
            ),
        )

        resume.cell(
            row=ligne,
            column=2,
        ).number_format = '#,##0.00 "CHF"'

    # ======================================
    # GRAPHIQUE COMPACT
    # ======================================

    graphique = BarChart()

    graphique.type = "bar"
    graphique.title = None
    graphique.legend = None

    graphique.width = 10
    graphique.height = 5

    donnees = Reference(
        resume,
        min_col=2,
        min_row=10,
        max_row=18,
    )

    categories = Reference(
        resume,
        min_col=1,
        min_row=11,
        max_row=18,
    )

    graphique.add_data(
        donnees,
        titles_from_data=True,
    )

    graphique.set_categories(
        categories
    )

    resume["A20"] = (
        "REPARTITION PAR CATEGORIE"
    )

    resume.add_chart(
        graphique,
        "A22",
    )

    # ======================================
    # GUIDE MOBILE
    # ======================================

    guide.column_dimensions["A"].width = 67

    guide["A1"] = "GUIDE MOBILE"

    guide["A1"].font = Font(
        size=17,
        bold=True,
        color=COULEUR_TITRE,
    )

    instructions = [
        "1. Ouvrir Saisie mobile.",
        "2. Remplir les cellules bleues.",
        "3. Indiquer objet, piece, quantite et prix.",
        "4. Le total se calcule automatiquement.",
        "5. Defiler vers la droite pour les details.",
        "6. Les alertes orange signalent un probleme.",
        "7. Consulter Resume mobile.",
        "8. Tester le produit avant commercialisation.",
    ]

    for ligne, texte in enumerate(
        instructions,
        start=3,
    ):

        guide.cell(
            row=ligne,
            column=1,
            value=texte,
        )

        guide.row_dimensions[
            ligne
        ].height = 30

    # ======================================
    # ENREGISTREMENT
    # ======================================

    wb.calculation.fullCalcOnLoad = True

    wb.save(chemin)


# ==========================================
# PROGRAMME PRINCIPAL
# ==========================================

def main():

    print("=" * 50)
    print(VERSION)
    print("Demarrage de la production")
    print("=" * 50)

    DOSSIER.mkdir(
        parents=True,
        exist_ok=True,
    )

    chemin = DOSSIER / FICHIER

    # Création du fichier V3.2

    if not chemin.exists():

        creer_excel(chemin)

        print("Nouveau fichier cree :", chemin)

    else:

        print("Fichier deja present :", chemin)

    # ======================================
    # FICHE COMMERCIALE
    # ======================================

    fiche = DOSSIER / (
        "inventaire-maison-pro-mobile-v32-fiche.md"
    )

    if not fiche.exists():

        fiche.write_text(
            """# Inventaire Maison PRO Mobile V3.2

## Description

Modele Excel adapte aux telephones.

## Fonctionnalites

- 200 lignes
- Calculs automatiques
- Listes deroulantes
- Alertes
- Tableau de bord
- Graphique compact
- Guide mobile

## Statut

Brouillon non publie.

Aucune vente automatique.
""",
            encoding="utf-8",
        )

    # ======================================
    # CATALOGUE
    # ======================================

    date = datetime.now(
        timezone.utc
    ).date()

    lignes = [
        "# MONEY AI BUSINESS V3.2",
        "",
        "Mise a jour : " + date.isoformat(),
        "",
        "Produits en preparation.",
        "Aucune vente automatique.",
        "",
    ]

    for fichier in sorted(
        DOSSIER.glob("*-fiche.md")
    ):

        lignes.append(
            f"- [{fichier.stem}]"
            f"(produits/{fichier.name})"
        )

    Path("catalogue.md").write_text(
        "\n".join(lignes) + "\n",
        encoding="utf-8",
    )

    print("Catalogue actualise")
    print("Production terminee")


if __name__ == "__main__":
    main()
