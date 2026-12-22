#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
MONEY AI BUSINESS V3.1 MOBILE

Création automatique d'un inventaire Excel
adapté aux petits écrans.

Fonctionnalités :
- Saisie simplifiée sur téléphone
- 200 lignes disponibles
- Calculs automatiques
- Listes déroulantes
- Alertes
- Tableau de bord mobile
- Graphique
- Guide d'utilisation
- Catalogue automatique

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

from openpyxl.chart import (
    BarChart,
    Reference,
)

from openpyxl.worksheet.datavalidation import (
    DataValidation,
)

from openpyxl.formatting.rule import FormulaRule


# ==================================================
# CONFIGURATION
# ==================================================

VERSION = "MONEY AI BUSINESS V3.1 MOBILE"

NAVY = "18344E"
TEAL = "087E8B"
PALE = "EDF6F7"
BLUE = "145EA8"

PRODUCT_FOLDER = "produits"

PRODUCT_NAME = "inventaire-maison-pro-mobile.xlsx"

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
# COLONNES
# ==================================================

HEADERS = [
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


# ==================================================
# MISE EN FORME
# ==================================================

def format_title(cell, text):

    cell.value = text

    cell.fill = PatternFill(
        fill_type="solid",
        fgColor=NAVY,
    )

    cell.font = Font(
        name="Aptos",
        size=16,
        bold=True,
        color="FFFFFF",
    )

    cell.alignment = Alignment(
        vertical="center",
    )


def format_header(cell, text):

    cell.value = text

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
        wrap_text=True,
        vertical="center",
    )


# ==================================================
# CREATION DU CLASSEUR
# ==================================================

def create_workbook(file_path):

    wb = Workbook()

    ws = wb.active

    ws.title = "Saisie mobile"

    ws.sheet_view.showGridLines = False

    ws.sheet_view.zoomScale = 85

    # ----------------------------------------------
    # TITRE
    # ----------------------------------------------

    ws.merge_cells("A1:E2")

    format_title(
        ws["A1"],
        "INVENTAIRE MAISON PRO",
    )

    ws.row_dimensions[1].height = 26

    ws.merge_cells("A3:E3")

    ws["A3"] = (
        "Remplissez A a D. "
        "Le total se calcule en E."
    )

    ws["A3"].font = Font(
        color="52697A",
        italic=True,
        size=10,
    )

    # ----------------------------------------------
    # EN-TETES
    # ----------------------------------------------

    for col, name in enumerate(
        HEADERS,
        start=1,
    ):

        format_header(
            ws.cell(
                row=5,
                column=col,
            ),
            name,
        )

    ws.row_dimensions[5].height = 34

    # ----------------------------------------------
    # LARGEUR DES COLONNES
    # ----------------------------------------------

    widths = {
        "A": 24,
        "B": 17,
        "C": 9,
        "D": 15,
        "E": 17,
        "F": 19,
        "G": 17,
        "H": 16,
        "I": 24,
        "J": 27,
        "K": 19,
    }

    for column, width in widths.items():

        ws.column_dimensions[
            column
        ].width = width

    # ----------------------------------------------
    # FILTRES
    # ----------------------------------------------

    ws.freeze_panes = "A6"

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
                if col not in (5, 11)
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
        # CALCUL AUTOMATIQUE DU TOTAL
        # ------------------------------------------

        ws.cell(
            row=row,
            column=5,
            value=(
                f'=IF(OR(A{row}="",'
                f'C{row}="",D{row}=""),'
                f'"",C{row}*D{row})'
            ),
        )

        # ------------------------------------------
        # ALERTES
        # ------------------------------------------

        formula = (
            f'=IF(A{row}="","",'
            f'IF(OR(C{row}="",D{row}=""),'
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
        # FORMATS
        # ------------------------------------------

        for col in (4, 5):

            ws.cell(
                row=row,
                column=col,
            ).number_format = '#,##0.00 "CHF"'

        ws.cell(
            row=row,
            column=8,
        ).number_format = "DD.MM.YYYY"

    # ==================================================
    # LISTES DEROULANTES
    # ==================================================

    validation_lists = [
        ("B", ROOMS),
        ("F", CATEGORIES),
        ("G", STATES),
    ]

    for column, values in validation_lists:

        formula = '"' + ",".join(values) + '"'

        validation = DataValidation(
            type="list",
            formula1=formula,
            allow_blank=True,
        )

        validation.showErrorMessage = True

        validation.error = (
            "Choisissez une valeur dans la liste."
        )

        ws.add_data_validation(validation)

        validation.add(
            f"{column}6:{column}205"
        )

    # ----------------------------------------------
    # VALEURS POSITIVES
    # ----------------------------------------------

    for column in ("C", "D"):

        validation = DataValidation(
            type="decimal",
            operator="greaterThanOrEqual",
            formula1="0",
            allow_blank=True,
        )

        validation.showErrorMessage = True

        validation.error = (
            "Entrez un nombre positif."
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
        FormulaRule(
            formula=[
                'AND($A6<>"",$K6<>"OK")'
            ],
            fill=PatternFill(
                fill_type="solid",
                fgColor="FFF0D5",
            ),
        ),
    )

    # ==================================================
    # TABLEAU DE BORD MOBILE
    # ==================================================

    dashboard = wb.create_sheet(
        "Resume mobile"
    )

    dashboard.sheet_view.showGridLines = False

    dashboard.sheet_view.zoomScale = 90

    dashboard.merge_cells("A1:D2")

    format_title(
        dashboard["A1"],
        "MON INVENTAIRE",
    )

    dashboard.row_dimensions[1].height = 28

    # ----------------------------------------------
    # LARGEURS
    # ----------------------------------------------

    dashboard_widths = {
        "A": 23,
        "B": 18,
        "C": 17,
        "D": 17,
        "E": 16,
        "F": 16,
    }

    for column, width in dashboard_widths.items():

        dashboard.column_dimensions[
            column
        ].width = width

    # ----------------------------------------------
    # INDICATEURS
    # ----------------------------------------------

    metrics = [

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
            '=COUNTIF('
            "'Saisie mobile'!K6:K205,"
            '"A completer")'
            '+COUNTIF('
            "'Saisie mobile'!K6:K205,"
            '"Reparation")'
            '+COUNTIF('
            "'Saisie mobile'!K6:K205,"
            '"Remplacement")',
        ),

    ]

    for row, (label, formula) in enumerate(
        metrics,
        start=4,
    ):

        dashboard.cell(
            row=row,
            column=1,
            value=label,
        )

        dashboard.cell(
            row=row,
            column=2,
            value=formula,
        )

        dashboard.cell(
            row=row,
            column=1,
        ).font = Font(
            bold=True,
            color=NAVY,
            size=12,
        )

        dashboard.cell(
            row=row,
            column=2,
        ).font = Font(
            bold=True,
            color=TEAL,
            size=15,
        )

    dashboard["B6"].number_format = (
        '#,##0.00 "CHF"'
    )

    # ==================================================
    # VALEUR PAR CATEGORIE
    # ==================================================

    format_header(
        dashboard["A10"],
        "Categorie",
    )

    format_header(
        dashboard["B10"],
        "Valeur CHF",
    )

    for row, category in enumerate(
        CATEGORIES,
        start=11,
    ):

        dashboard.cell(
            row=row,
            column=1,
            value=category,
        )

        formula = (
            "=SUMIF("
            "'Saisie mobile'!F$6:F$205,"
            f"A{row},"
            "'Saisie mobile'!E$6:E$205)"
        )

        dashboard.cell(
            row=row,
            column=2,
            value=formula,
        )

        dashboard.cell(
            row=row,
            column=2,
        ).number_format = '#,##0.00 "CHF"'

    # ==================================================
    # GRAPHIQUE
    # ==================================================

    chart = BarChart()

    chart.type = "bar"

    chart.title = "Valeur par categorie"

    chart.width = 15
    chart.height = 8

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

    dashboard.add_chart(
        chart,
        "A21",
    )

    # ==================================================
    # GUIDE MOBILE
    # ==================================================

    guide = wb.create_sheet("Guide")

    guide.sheet_view.showGridLines = False

    guide.column_dimensions["A"].width = 85

    format_title(
        guide["A1"],
        "GUIDE MOBILE",
    )

    instructions = [

        "1. Ouvrez Saisie mobile.",

        "2. Les 5 premieres colonnes sont prioritaires.",

        "3. Saisissez objet, piece, quantite et prix.",

        "4. Le total se calcule automatiquement.",

        "5. Faites defiler vers la droite pour les details.",

        "6. Consultez Resume mobile pour les indicateurs.",

        "7. Les cellules bleues sont a completer.",

        "8. Les calculs sont affiches en noir.",

        "9. Conservez vos inventaires personnels en prive.",

        "10. Testez ce brouillon avant toute vente.",

    ]

    for row, text in enumerate(
        instructions,
        start=3,
    ):

        guide.cell(
            row=row,
            column=1,
            value=text,
        )

        guide.row_dimensions[row].height = 25

    # ----------------------------------------------
    # RECALCUL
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

    print("Optimisation mobile")

    print("=" * 50)

    folder = Path(PRODUCT_FOLDER)

    folder.mkdir(
        exist_ok=True
    )

    product_path = folder / PRODUCT_NAME

    if not product_path.exists():

        create_workbook(product_path)

    # ----------------------------------------------
    # FICHE COMMERCIALE
    # ----------------------------------------------

    card_path = folder / (
        "inventaire-maison-pro-mobile-fiche.md"
    )

    if not card_path.exists():

        content = """# Inventaire Maison PRO Mobile

## Description

Classeur Excel adapte au telephone.

## Fonctionnalites

- Saisie mobile simplifiee
- 200 lignes
- Calculs automatiques
- Listes deroulantes
- Alertes
- Tableau de bord
- Graphique
- Guide utilisateur

## Statut

Brouillon non publie.

Prix et demande non verifies.

Aucune vente automatique.
"""

        card_path.write_text(
            content,
            encoding="utf-8",
        )

    # ----------------------------------------------
    # CATALOGUE
    # ----------------------------------------------

    today = datetime.now(
        timezone.utc
    ).date()

    lines = [

        "# MONEY AI BUSINESS V3.1 - Catalogue",

        "",

        "Mise a jour : "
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
        "Classeur mobile prepare :",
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
