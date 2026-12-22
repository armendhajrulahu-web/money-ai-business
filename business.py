#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
MONEY AI BUSINESS V3 PRO

Création automatique d'un modèle Excel
professionnel d'inventaire domestique.

Fonctionnalités :
- 200 lignes de saisie
- Listes déroulantes
- Calculs automatiques
- Tableau de bord
- Graphique
- Alertes
- Guide d'utilisation
- Catalogue commercial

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

from openpyxl.worksheet.datavalidation import (
    DataValidation,
)

from openpyxl.formatting.rule import CellIsRule
from openpyxl.utils import get_column_letter


# ==================================================
# CONFIGURATION
# ==================================================

VERSION = "MONEY AI BUSINESS V3 PRO"

NAVY = "17324D"
TEAL = "087E8B"
PALE = "E9F4F5"
BLUE = "1261A0"
ORANGE = "FFF0D5"

PRODUCT_FOLDER = "produits"

PRODUCT_NAME = "inventaire-maison-pro.xlsx"

MAX_ROWS = 200


# ==================================================
# CATEGORIES
# ==================================================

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

ROOMS = [
    "Salon",
    "Cuisine",
    "Chambre",
    "Bureau",
    "Salle de bains",
    "Cave",
    "Garage",
    "Autre",
]

STATES = [
    "Excellent",
    "Bon",
    "A reparer",
    "A remplacer",
]


# ==================================================
# COLONNES DU TABLEAU
# ==================================================

HEADERS = [
    "Objet",
    "Categorie",
    "Piece",
    "Quantite",
    "Valeur unitaire CHF",
    "Date achat",
    "Etat",
    "Reference / serie",
    "Notes",
    "Valeur totale CHF",
    "A verifier",
]


# ==================================================
# MISE EN FORME DES EN-TETES
# ==================================================

def format_header(cell):

    cell.fill = PatternFill(
        fill_type="solid",
        fgColor=TEAL,
    )

    cell.font = Font(
        name="Aptos",
        size=10,
        bold=True,
        color="FFFFFF",
    )

    cell.alignment = Alignment(
        vertical="center",
        wrap_text=True,
    )


# ==================================================
# CREATION DU CLASSEUR
# ==================================================

def create_workbook(file_path):

    wb = Workbook()

    ws = wb.active
    ws.title = "Inventaire"

    ws.sheet_view.showGridLines = False

    # ----------------------------------------------
    # TITRE
    # ----------------------------------------------

    ws.merge_cells("A1:K2")

    ws["A1"] = (
        "INVENTAIRE MAISON | EDITION PRO"
    )

    ws["A1"].font = Font(
        name="Aptos Display",
        size=20,
        bold=True,
        color="FFFFFF",
    )

    ws["A1"].fill = PatternFill(
        fill_type="solid",
        fgColor=NAVY,
    )

    ws["A1"].alignment = Alignment(
        vertical="center",
    )

    ws.row_dimensions[1].height = 28
    ws.row_dimensions[2].height = 16

    ws.merge_cells("A3:K3")

    ws["A3"] = (
        "Completez les colonnes bleues. "
        "Les valeurs et alertes sont calculees "
        "automatiquement."
    )

    ws["A3"].font = Font(
        italic=True,
        color="52697A",
        size=11,
    )

    # ----------------------------------------------
    # EN-TETES
    # ----------------------------------------------

    for col, name in enumerate(HEADERS, 1):

        cell = ws.cell(
            row=5,
            column=col,
            value=name,
        )

        format_header(cell)

    ws.row_dimensions[5].height = 36

    # ----------------------------------------------
    # LARGEUR DES COLONNES
    # ----------------------------------------------

    widths = [
        28, 21, 20, 13, 22, 17,
        18, 24, 30, 22, 18,
    ]

    for index, width in enumerate(widths, 1):

        letter = get_column_letter(index)

        ws.column_dimensions[letter].width = width

    # ----------------------------------------------
    # FILTRES ET FIGEMENT
    # ----------------------------------------------

    ws.freeze_panes = "D6"

    ws.auto_filter.ref = "A5:K205"

    # ----------------------------------------------
    # LIGNES DE SAISIE
    # ----------------------------------------------

    for row in range(6, 206):

        for col in range(1, 12):

            cell = ws.cell(
                row=row,
                column=col,
            )

            background = (
                "FFFFFF"
                if row % 2
                else PALE
            )

            cell.fill = PatternFill(
                fill_type="solid",
                fgColor=background,
            )

            color = (
                BLUE
                if col <= 9
                else "1F2D38"
            )

            cell.font = Font(
                name="Aptos",
                size=10,
                color=color,
            )

            cell.alignment = Alignment(
                vertical="center",
            )

        # ------------------------------------------
        # CALCUL DE LA VALEUR TOTALE
        # ------------------------------------------

        ws.cell(
            row=row,
            column=10,
            value=(
                f'=IF(OR(A{row}="",'
                f'D{row}="",E{row}=""),'
                f'"",D{row}*E{row})'
            ),
        )

        # ------------------------------------------
        # DETECTION DES ALERTES
        # ------------------------------------------

        formula = (
            f'=IF(A{row}="","",'
            f'IF(OR(D{row}="",E{row}="",'
            f'D{row}<0,E{row}<0),'
            f'"A completer",'
            f'IF(G{row}="A reparer",'
            f'"Reparation",'
            f'IF(G{row}="A remplacer",'
            f'"Remplacement","OK"))))'
        )

        ws.cell(
            row=row,
            column=11,
            value=formula,
        )

        # ------------------------------------------
        # FORMATS NUMERIQUES
        # ------------------------------------------

        ws.cell(
            row=row,
            column=5,
        ).number_format = '#,##0.00 "CHF"'

        ws.cell(
            row=row,
            column=10,
        ).number_format = '#,##0.00 "CHF"'

        ws.cell(
            row=row,
            column=6,
        ).number_format = "DD.MM.YYYY"

    # ----------------------------------------------
    # LISTES DEROULANTES
    # ----------------------------------------------

    validation_lists = [
        ("B", CATEGORIES),
        ("C", ROOMS),
        ("G", STATES),
    ]

    for column, values in validation_lists:

        formula = '"' + ",".join(values) + '"'

        validation = DataValidation(
            type="list",
            formula1=formula,
            allow_blank=True,
        )

        validation.error = (
            "Choisissez une valeur dans la liste."
        )

        validation.errorTitle = (
            "Valeur non reconnue"
        )

        validation.showErrorMessage = True

        ws.add_data_validation(validation)

        validation.add(
            f"{column}6:{column}205"
        )

    # ----------------------------------------------
    # CONTROLE DES VALEURS POSITIVES
    # ----------------------------------------------

    for column in ["D", "E"]:

        validation = DataValidation(
            type="decimal",
            operator="greaterThanOrEqual",
            formula1="0",
            allow_blank=True,
        )

        validation.showErrorMessage = True

        validation.error = (
            "Entrez une valeur positive ou zero."
        )

        ws.add_data_validation(validation)

        validation.add(
            f"{column}6:{column}205"
        )

    # ----------------------------------------------
    # ALERTES VISUELLES
    # ----------------------------------------------

    ws.conditional_formatting.add(
        "K6:K205",
        CellIsRule(
            operator="equal",
            formula=['"A completer"'],
            fill=PatternFill(
                fill_type="solid",
                fgColor=ORANGE,
            ),
        ),
    )

    # ==================================================
    # TABLEAU DE BORD
    # ==================================================

    dashboard = wb.create_sheet(
        "Tableau de bord",
        0,
    )

    dashboard.sheet_view.showGridLines = False

    dashboard.merge_cells("A1:H2")

    dashboard["A1"] = (
        "TABLEAU DE BORD | INVENTAIRE"
    )

    dashboard["A1"].font = Font(
        size=20,
        bold=True,
        color="FFFFFF",
    )

    dashboard["A1"].fill = PatternFill(
        fill_type="solid",
        fgColor=NAVY,
    )

    dashboard["A1"].alignment = Alignment(
        vertical="center",
    )

    # ----------------------------------------------
    # INDICATEURS
    # ----------------------------------------------

    dashboard["A4"] = "Objets enregistres"

    dashboard["B4"] = (
        "=COUNTA(Inventaire!A6:A205)"
    )

    dashboard["D4"] = "Quantite totale"

    dashboard["E4"] = (
        "=SUM(Inventaire!D6:D205)"
    )

    dashboard["A6"] = "Valeur totale CHF"

    dashboard["B6"] = (
        "=SUM(Inventaire!J6:J205)"
    )

    dashboard["D6"] = "A verifier"

    dashboard["E6"] = (
        '=COUNTIF(Inventaire!K6:K205,'
        '"A completer")'
        '+COUNTIF(Inventaire!K6:K205,'
        '"Reparation")'
        '+COUNTIF(Inventaire!K6:K205,'
        '"Remplacement")'
    )

    for position in [
        "A4", "D4", "A6", "D6"
    ]:

        dashboard[position].font = Font(
            color=NAVY,
            bold=True,
            size=12,
        )

    for position in [
        "B4", "E4", "B6", "E6"
    ]:

        dashboard[position].font = Font(
            color=TEAL,
            bold=True,
            size=18,
        )

    dashboard["B6"].number_format = (
        '#,##0.00 "CHF"'
    )

    # ----------------------------------------------
    # VALEUR PAR CATEGORIE
    # ----------------------------------------------

    dashboard["A9"] = "Valeur par categorie"

    dashboard["A9"].font = Font(
        bold=True,
        size=14,
        color=NAVY,
    )

    dashboard["A10"] = "Categorie"
    dashboard["B10"] = "Valeur CHF"

    format_header(dashboard["A10"])
    format_header(dashboard["B10"])

    for row, category in enumerate(
        CATEGORIES,
        start=11,
    ):

        dashboard.cell(
            row=row,
            column=1,
            value=category,
        )

        dashboard.cell(
            row=row,
            column=2,
            value=(
                f'=SUMIF('
                f'Inventaire!B$6:B$205,'
                f'A{row},'
                f'Inventaire!J$6:J$205)'
            ),
        )

        dashboard.cell(
            row=row,
            column=2,
        ).number_format = '#,##0.00 "CHF"'

    # ----------------------------------------------
    # GRAPHIQUE
    # ----------------------------------------------

    chart = BarChart()

    chart.type = "bar"

    chart.title = "Repartition des valeurs"

    chart.y_axis.title = "Categorie"
    chart.x_axis.title = "CHF"

    data = Reference(
        dashboard,
        min_col=2,
        min_row=10,
        max_row=18,
    )

    categories = Reference(
        dashboard,
        min_col=1,
        min_row=11,
        max_row=18,
    )

    chart.add_data(
        data,
        titles_from_data=True,
    )

    chart.set_categories(categories)

    chart.width = 17
    chart.height = 9

    dashboard.add_chart(
        chart,
        "D10",
    )

    for column in "ABCDEFGH":

        dashboard.column_dimensions[
            column
        ].width = 20

    dashboard.column_dimensions["A"].width = 27
    dashboard.column_dimensions["D"].width = 25

    # ==================================================
    # GUIDE UTILISATEUR
    # ==================================================

    guide = wb.create_sheet("Guide")

    guide.sheet_view.showGridLines = False

    guide.column_dimensions["A"].width = 110

    guide["A1"] = "GUIDE DE DEMARRAGE"

    guide["A1"].font = Font(
        size=20,
        bold=True,
        color=NAVY,
    )

    instructions = [

        "1. Dans Inventaire, saisissez un objet par ligne.",

        "2. Vous disposez de 200 lignes de saisie.",

        "3. Choisissez une categorie, une piece et un etat.",

        "4. Indiquez la quantite et la valeur unitaire.",

        "5. La valeur totale est calculee automatiquement.",

        "6. Les alertes signalent les informations manquantes.",

        "7. Consultez le Tableau de bord pour les statistiques.",

        "8. Utilisez les filtres pour retrouver vos objets.",

        "9. Conservez une copie privee de votre inventaire.",

        "10. Les valeurs sont indicatives.",

        "11. Testez ce brouillon avant toute commercialisation.",

    ]

    for row, text in enumerate(
        instructions,
        start=3,
    ):

        cell = guide.cell(
            row=row,
            column=1,
            value=text,
        )

        cell.font = Font(
            size=11,
            color="34495E",
        )

        guide.row_dimensions[row].height = 25

    # ----------------------------------------------
    # RECALCUL A L'OUVERTURE
    # ----------------------------------------------

    wb.calculation.fullCalcOnLoad = True

    # ----------------------------------------------
    # ENREGISTREMENT
    # ----------------------------------------------

    wb.save(file_path)


# ==================================================
# PROGRAMME PRINCIPAL
# ==================================================

def main():

    print("=" * 50)

    print(VERSION)

    print("Budget : 0 CHF")

    print("Creation de produits Excel")

    print("=" * 50)

    folder = Path(PRODUCT_FOLDER)

    folder.mkdir(
        exist_ok=True
    )

    product_path = folder / PRODUCT_NAME

    # Ne pas remplacer un produit deja cree.

    if not product_path.exists():

        create_workbook(product_path)

    # ----------------------------------------------
    # FICHE COMMERCIALE
    # ----------------------------------------------

    card_path = folder / (
        "inventaire-maison-pro-fiche.md"
    )

    if not card_path.exists():

        card_content = """# Inventaire maison PRO

## Description

Classeur Excel pour organiser les biens
et objets de la maison.

## Fonctionnalites

- 200 lignes de saisie
- Listes deroulantes
- Calculs automatiques
- Tableau de bord
- Graphique
- Alertes
- Guide utilisateur

## Statut

Brouillon a tester avant commercialisation.

## Prix

A definir apres verification de la demande.

Aucune vente automatique.
"""

        card_path.write_text(
            card_content,
            encoding="utf-8",
        )

    # ----------------------------------------------
    # CATALOGUE
    # ----------------------------------------------

    today = datetime.now(
        timezone.utc
    ).date()

    lines = [

        "# MONEY AI BUSINESS V3 - Catalogue",

        "",

        "Derniere mise a jour : "
        + today.isoformat(),

        "",

        "Brouillons non publies.",

        "Aucune vente effectuee.",

        "",

    ]

    for file in sorted(
        folder.glob("*-fiche.md")
    ):

        lines.append(
            "- ["
            + file.stem
            + "](produits/"
            + file.name
            + ")"
        )

    Path("catalogue.md").write_text(
        "\n".join(lines) + "\n",
        encoding="utf-8",
    )

    print(
        "Produit prepare :",
        product_path,
    )

    print(
        "Catalogue mis a jour."
    )

    print(
        "Aucune transaction effectuee."
    )


if __name__ == "__main__":

    main()
