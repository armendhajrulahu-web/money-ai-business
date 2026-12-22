#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MONEY AI BUSINESS : prototypes originaux et fiches de vente, sans vente automatique."""
import csv
import datetime as dt
import io
from pathlib import Path

IDEAS = [
    ("Suivi de budget familial", "budget-familial", "Organisation", ["Date", "Catégorie", "Description", "Entrée CHF", "Sortie CHF", "Solde CHF"], "Aider à suivre ses recettes et dépenses personnelles."),
    ("Planificateur de repas", "repas-semaine", "Vie quotidienne", ["Jour", "Repas", "Ingrédients", "Quantité", "À acheter", "Préparé"], "Organiser les repas et préparer une liste de courses."),
    ("Suivi de projets personnels", "projets-personnels", "Productivité", ["Projet", "Tâche", "Priorité", "Échéance", "Statut", "Commentaires"], "Organiser des projets avec un tableau simple."),
    ("Inventaire domestique", "inventaire-maison", "Maison", ["Objet", "Pièce", "Quantité", "Date d'achat", "Valeur indicative CHF", "Notes"], "Répertorier les biens et objets de la maison."),
    ("Planning de révisions", "revisions", "Éducation", ["Matière", "Sujet", "Date prévue", "Durée min", "Statut", "Résultat"], "Planifier les révisions et suivre les progrès."),
    ("Suivi de dépenses d'événement", "budget-evenement", "Événements", ["Poste", "Budget CHF", "Dépense CHF", "Payé", "Responsable", "Remarques"], "Préparer le budget d'un événement privé."),
    ("Calendrier de publications", "publications", "Marketing", ["Date", "Canal", "Sujet", "Format", "Statut", "Lien"], "Planifier des publications pour les réseaux sociaux."),
]

def create_csv(headers):
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(headers)
    return buffer.getvalue()

def main():
    today = dt.datetime.now(dt.timezone.utc).date()
    idea = IDEAS[today.toordinal() % len(IDEAS)]
    title, slug, category, columns, use = idea
    folder = Path("produits")
    folder.mkdir(exist_ok=True)
    product = folder / (slug + ".csv")
    if not product.exists():
        product.write_text(create_csv(columns), encoding="utf-8-sig")
    card = folder / (slug + "-fiche.md")
    if not card.exists():
        card.write_text(
            f"# {title}\n\n**Catégorie :** {category}\n\n**Utilité :** {use}\n\n"
            "**Livrable :** modèle CSV à compléter, compatible avec la plupart des tableurs.\n\n"
            "**Prix :** à tester après étude du marché. Aucun prix ni demande vérifiés.\n\n"
            "**Description commerciale (brouillon) :** Un modèle simple et modifiable pour "
            + use[0].lower() + use[1:] + "\n\n"
            "**Contrôles avant vente :** vérifier l'utilité, tester les formules si ajoutées, "
            "personnaliser le modèle, vérifier les droits et les conditions de la plateforme.\n",
            encoding="utf-8",
        )
    catalog = Path("catalogue.md")
    entries = sorted(folder.glob("*-fiche.md"))
    lines = ["# MONEY AI BUSINESS - Catalogue en préparation", "",
             f"Dernière mise à jour : {today.isoformat()}", "",
             "**Brouillons uniquement : aucun produit publié, aucune vente effectuée.**", "",
             "Les idées ci-dessous ne proviennent pas d'une étude de marché vérifiée.", ""]
    for entry in entries:
        lines.append(f"- [{entry.stem}](produits/{entry.name})")
    catalog.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Créé ou conservé : {product}, {card}. Catalogue : {len(entries)} fiches.")

if __name__ == "__main__":
    main()
