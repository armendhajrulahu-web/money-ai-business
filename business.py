#!/usr/bin/env python3
# -*- coding: utf-8 -*-

"""
MONEY AI BUSINESS V3.2 MOBILE

Création automatique d'un inventaire Excel
optimisé pour les téléphones.

Fonctionnalités :
- 200 lignes de saisie
- Cellules de saisie en bleu clair
- Lignes plus hautes
- Calculs automatiques
- Listes déroulantes
- Alertes visuelles
- Tableau de bord compact
- Graphique réduit
- Guide mobile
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
    Border,
    Side,
)
from openpyxl.chart import BarChart, Reference
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule


# ==================================================
# CONFIGURATION
# ==================================================

VERSION = "MONEY AI BUSINESS V3.2 MOBILE"

OUT = Path("produits")

NAME = "inventaire-maison-pro-mobile-v32.xlsx"

NAVY = "17344C"
TEAL = "087E8B"
BLUE = "EAF5FF"
PALE = "F3F8F9"
ORANGE = "FFE3C2"


# ==================================================
# LISTES DEROULANTES
# ==================================================

CATS = [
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
# CREATION DU CLASSEUR
# ==================================================

def build(path):

    w = Workbook()

    s = w.active
    s.title = "Saisie mobile"

    d = w.create_sheet("Resume mobile")
    g = w.create_sheet("Guide")

    for sh in w:
        sh.sheet_view.showGridLines = False
        sh.sheet_view.zoomScale = 90

    # ==================================================
    # FEUILLE SAISIE MOBILE
    # ==================================================

    s.merge_cells("A1:E2")

    s["A1"] = "INVENTAIRE MAISON PRO"

    s["A1"].font = Font(
        name="Aptos",
        size=15,
        bold=True,
        color="FFFFFF",
    )

    s["A1"].fill = PatternFill(
        fill_type="solid",
        fgColor=NAVY,
    )

    s["A1"].alignment = Alignment(
        vertical="center",
    )

    s.row_dimensions[1].height = 26
    s.row_dimensions[2].height = 15

    s.merge_cells("A3:E3")

    s["A3"] = "Saisir A-D ; total automatique en E"

    s["A3"].font = Font(
        size=10,
        italic=True,
        color=NAVY,
    )

    # --------------------------------------------------
    # COLONNES
    # --------------------------------------------------

    heads = [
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

    widths = [
        23,
        16,
        9,
        14,
        16,
        19,
        17,
        15,
        20,
        25,
        19,
    ]

    for i, (h, wd) in enumerate(
        zip(heads, widths),
        start=1,
    ):

        c = s.cell(5, i, h)

        c.fill = PatternFill(
            fill_type="solid",
            fgColor=TEAL,
        )

        c.font = Font(
            bold=True,
            color="FFFFFF",
            size=10,
        )

        c.alignment = Alignment(
            wrap_text=True,
            vertical="center",
        )

        s.column_dimensions[c.column_letter].width = wd

    s.row_dimensions[5].height = 36

    s.freeze_panes = "A6"
    s.auto_filter.ref = "A5:K205"

    # ==================================================
    # 200 LIGNES DE SAISIE
    # ==================================================

    for r in range(6, 206):

        # Lignes plus hautes pour les téléphones
        s.row_dimensions[r].height = 27

        for col in range(1, 12):

            c = s.cell(r, col)

            # Bleu clair pour les cellules modifiables
            if col in (1, 2, 3, 4, 6, 7, 8, 9, 10):
                bg = BLUE
            else:
                bg = "FFFFFF" if r % 2 else PALE

            c.fill = PatternFill(
                fill_type="solid",
                fgColor=bg,
            )

            color = (
                "125E9A"
                if col not in (5, 11)
                else NAVY
            )

            c.font = Font(
                name="Aptos",
                size=11,
                color=color,
            )

            c.alignment = Alignment(
                vertical="center",
            )

            c.border = Border(
                bottom=Side(
                    style="hair",
                    color="D8E6E9",
                )
            )

        # --------------------------------------------------
        # CALCUL AUTOMATIQUE DU TOTAL
        # --------------------------------------------------

        s.cell(
            r,
            5,
            (
                f'=IF(OR(A{r}="",C{r}="",D{r}=""),'
                f'"",IF(OR(C{r}<0,D{r}<0),'
                f'"",C{r}*D{r}))'
            ),
        )

        # --------------------------------------------------
        # ALERTES
        # --------------------------------------------------

        s.cell(
            r,
            11,
            (
                f'=IF(A{r}="","",'
                f'IF(OR(C{r}="",D{r}="",'
                f'C{r}<0,D{r}<0),'
                f'"A completer",'
                f'IF(G{r}="A reparer",'
                f'"Reparation",'
                f'IF(G{r}="A remplacer",'
                f'"Remplacement","OK"))))'
            ),
        )

        # --------------------------------------------------
        # FORMATS
        # --------------------------------------------------

        for col in (4, 5):

            s.cell(
                r,
                col,
            ).number_format = '#,##0.00 "CHF"'

        s.cell(
            r,
            8,
        ).number_format = "DD.MM.YYYY"

    # ==================================================
    # LISTES DEROULANTES
    # ==================================================

    for col, values in [
        ("B", ROOMS),
        ("F", CATS),
        ("G", STATES),
    ]:

        formula = '"' + ",".join(values) + '"'

        v = DataValidation(
            type="list",
            formula1=formula,
            allow_blank=True,
        )

        v.showErrorMessage = True
        v.error = "Choisir une valeur dans la liste"

        s.add_data_validation(v)

        v.add(f"{col}6:{col}205")

    # ==================================================
    # CONTROLE DES NOMBRES
    # ==================================================

    for col in ("C", "D"):

        v = DataValidation(
            type="decimal",
            operator="greaterThanOrEqual",
            formula1="0",
            allow_blank=True,
        )

        v.showErrorMessage = True

        v.error = "Entrer une valeur positive ou zero"

        s.add_data_validation(v)

        v.add(f"{col}6:{col}205")

    # ==================================================
    # ALERTES ORANGE
    # ==================================================

    s.conditional_formatting.add(
        "K6:K205",
        FormulaRule(
            formula=[
                'AND($A6<>"",$K6<>"OK")'
            ],
            fill=PatternFill(
                fill_type="solid",
                fgColor=ORANGE,
            ),
            font=Font(
                bold=True,
                color="9C3C00",
            ),
        ),
    )

    # ==================================================
    # TABLEAU DE BORD MOBILE
    # ==================================================

    d.merge_cells("A1:C2")

    d["A1"] = "MON INVENTAIRE"

    d["A1"].font = Font(
        size=16,
        bold=True,
        color="FFFFFF",
    )

    d["A1"].fill = PatternFill(
        fill_type="solid",
        fgColor=NAVY,
    )

    d["A1"].alignment = Alignment(
        vertical="center",
    )

    for col, wd in {
        "A": 23,
        "B": 19,
        "C": 14,
        "D": 14,
    }.items():

        d.column_dimensions[col].width = wd

    # ==================================================
    # INDICATEURS
    # ==================================================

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

    for r, (label, formula) in enumerate(
        metrics,
        start=4,
    ):

        d.cell(
            r,
            1,
            label,
        ).font = Font(
            size=12,
            bold=True,
            color=NAVY,
        )

        d.cell(
            r,
            2,
            formula,
        ).font = Font(
            size=15,
            bold=True,
            color=TEAL,
        )

        d.row_dimensions[r].height = 28

    d["B6"].number_format = '#,##0.00 "CHF"'

    # ==================================================
    # VALEUR PAR CATEGORIE
    # ==================================================

    for col, h in [
        (1, "Categorie"),
        (2, "Valeur CHF"),
    ]:

        c = d.cell(10, col, h)

        c.fill = PatternFill(
            fill_type="solid",
            fgColor=TEAL,
        )

        c.font = Font(
            bold=True,
            color="FFFFFF",
        )

    for r, cat in enumerate(
        CATS,
        start=11,
    ):

        d.cell(
            r,
            1,
            cat,
        )

        d.cell(
            r,
            2,
            (
                "=SUMIF("
                "'Saisie mobile'!F$6:F$205,"
                f"A{r},"
                "'Saisie mobile'!E$6:E$205)"
            ),
        ).number_format = '#,##0.00 "CHF"'

        d.row_dimensions[r].height = 23

    # ==================================================
    # GRAPHIQUE COMPACT
    # ==================================================

    chart = BarChart()

    chart.type = "bar"

    # Suppression du grand titre
    chart.title = None
    chart.legend = None

    # Graphique plus petit
    chart.width = 10
    chart.height = 5

    data = Reference(
        d,
        min_col=2,
        min_row=10,
        max_row=18,
    )

    categories = Reference(
        d,
        min_col=1,
        min_row=11,
        max_row=18,
    )

    chart.add_data(
        data,
        titles_from_data=True,
    )

    chart.set_categories(categories)

    d["A20"] = "REPARTITION PAR CATEGORIE"

    d["A20"].font = Font(
        bold=True,
        color=NAVY,
        size=11,
    )

    d.add_chart(
        chart,
        "A22",
    )

    # ==================================================
    # GUIDE MOBILE
    # ==================================================

    g.column_dimensions["A"].width = 67

    g["A1"] = "GUIDE MOBILE"

    g["A1"].font = Font(
        size=17,
        bold=True,
        color=NAVY,
    )

    instructions = [
        "1. Ouvrir Saisie mobile.",
        "2. Remplir les cases bleues : objet, piece, quantite et prix.",
        "3. Le total se calcule dans la colonne E.",
        "4. Defiler vers la droite pour categorie, etat et notes.",
        "5. Les alertes orange indiquent une action necessaire.",
        "6. Consulter Resume mobile pour les totaux.",
        "7. Ne pas enregistrer des donnees personnelles sur un depot public.",
        "8. Tester les formules et listes sur votre appareil avant vente.",
    ]

    for r, text in enumerate(
        instructions,
        start=3,
    ):

        g.cell(
            r,
            1,
            text,
        ).font = Font(
            size=12,
            color=NAVY,
        )

        g.row_dimensions[r].height = 30

    # ==================================================
    # RECALCUL ET ENREGISTREMENT
    # ==================================================

    w.calculation.fullCalcOnLoad = True

    w.save(path)


# ==================================================
# PROGRAMME PRINCIPAL
# ==================================================

def main():

    print("=" * 50)
    print(VERSION)
    print("Budget : 0 CHF")
    print("=" * 50)

    OUT.mkdir(exist_ok=True)

    path = OUT / NAME

    # Conserver les anciens produits

    if not path.exists():
        build(path)

    # ==================================================
    # FICHE COMMERCIALE
    # ==================================================

    card = OUT / (
        "inventaire-maison-pro-mobile-v32-fiche.md"
    )

    if not card.exists():

        card.write_text(
            """# Inventaire Maison PRO Mobile V3.2

## Description

Classeur Excel optimise pour les telephones.

## Fonctionnalites

- 200 lignes de saisie
- Cellules bleues
- Calculs automatiques
- Listes deroulantes
- Alertes orange
- Tableau de bord compact
- Graphique
- Guide utilisateur

## Statut

Brouillon a tester avant commercialisation.

Aucune vente automatique.
""",
            encoding="utf-8",
        )

    # ==================================================
    # CATALOGUE AUTOMATIQUE
    # ==================================================

    today = datetime.now(
        timezone.utc
    ).date()

    lines = [
        "# MONEY AI BUSINESS V3.2 - Catalogue",
        "",
        "Mise a jour : " + today.isoformat(),
        "",
        "Brouillons non publies.",
        "Aucune vente effectuee.",
        "",
    ]

    for file in sorted(
        OUT.glob("*-fiche.md")
    ):

        lines.append(
            f"- [{file.stem}]"
            f"(produits/{file.name})"
        )

    Path("catalogue.md").write_text(
        "\n".join(lines) + "\n",
        encoding="utf-8",
    )

    print("Produit prepare :", path)
    print("Catalogue mis a jour.")
    print("Aucune transaction effectuee.")


if __name__ == "__main__":
    main()
