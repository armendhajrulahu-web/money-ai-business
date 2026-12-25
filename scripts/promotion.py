import random
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo


# ==========================================
# MONEY AI BUSINESS ULTIMATE
# AGENT DE PROMOTION AUTOMATIQUE
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

DOSSIER = BASE_DIR / "promotions"

DOSSIER.mkdir(
    parents=True,
    exist_ok=True
)

PRODUIT = "Inventaire Maison PRO Mobile V3.2"

PRIX = "6,90 CHF"

LIEN = "https://payhip.com/b/FJxcq"


# ==========================================
# DATE SUISSE
# ==========================================

maintenant = datetime.now(
    ZoneInfo("Europe/Zurich")
)

date = maintenant.strftime("%d.%m.%Y")


# ==========================================
# TEXTES PUBLICITAIRES
# ==========================================

publications = [

    """
Vous souhaitez mieux organiser les biens de votre maison ?

Découvrez Inventaire Maison PRO Mobile V3.2.

Un tableau Excel pratique pour suivre vos objets,
leur valeur et leurs garanties.

200 lignes d'inventaire.
Calculs automatiques.
Tableau de bord.

Prix : 6,90 CHF.
""",

    """
Savez-vous combien valent les objets de votre maison ?

Avec Inventaire Maison PRO Mobile V3.2,
organisez facilement vos biens.

Classement par pièce.
Suivi des garanties.
Alertes automatiques.

Disponible à 6,90 CHF.
""",

    """
Simplifiez votre organisation quotidienne !

Inventaire Maison PRO Mobile V3.2
vous aide à suivre vos biens personnels.

Compatible avec Microsoft Excel.
Tableau de bord.
Graphique de suivi.
Guide d'utilisation.

Téléchargement numérique : 6,90 CHF.
""",

    """
Un inventaire clair pour votre maison !

Enregistrez vos objets,
leurs quantités et leurs valeurs.

Inventaire Maison PRO Mobile V3.2.

200 lignes disponibles.
Calculs automatiques.
Suivi des garanties.

Prix : 6,90 CHF.
""",

    """
Organisez votre maison avec Excel.

Inventaire Maison PRO Mobile V3.2
vous permet de centraliser vos informations.

Simple à personnaliser.
Pratique sur ordinateur.
Utilisable avec Excel mobile.

Disponible pour 6,90 CHF.
"""
]


# ==========================================
# CHOISIR UNE PUBLICATION
# ==========================================

def choisir_publication():

    numero = maintenant.toordinal() % len(publications)

    return publications[numero].strip()


# ==========================================
# GENERER LA PUBLICATION
# ==========================================

def generer_publication():

    texte = choisir_publication()

    publication = f"""
MONEY AI BUSINESS ULTIMATE

PUBLICATION DU {date}

{texte}

Découvrez le produit :

{LIEN}

#InventaireMaison
#Excel
#OrganisationMaison
#Productivite
"""

    chemin = DOSSIER / "publication_du_jour.txt"

    chemin.write_text(
        publication,
        encoding="utf-8"
    )

    print("Publication créée")

    print(publication)


# ==========================================
# PROGRAMME PRINCIPAL
# ==========================================

if __name__ == "__main__":

    generer_publication()
