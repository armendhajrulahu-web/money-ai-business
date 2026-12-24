"""Tableau statique en lecture seule pour money-ai-business."""
import html
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote

BASE = Path(__file__).resolve().parent
PRODUITS = BASE / 'produits'
SORTIES = BASE / 'tableau_business'
EXTENSIONS = {'.pdf', '.xlsx', '.docx', '.txt', '.md', '.csv', '.zip', '.html', '.png', '.jpg', '.jpeg'}


def e(value):
    return html.escape(str(value), quote=True)


def construire():
    SORTIES.mkdir(exist_ok=True)
    fichiers = []
    if PRODUITS.is_dir():
        for path in sorted(PRODUITS.rglob('*')):
            if not path.is_file() or path.is_symlink() or path.suffix.lower() not in EXTENSIONS:
                continue
            relatif = path.relative_to(BASE).as_posix()
            fichiers.append({'nom': path.name, 'chemin': relatif, 'type': path.suffix.lower().lstrip('.'), 'taille_octets': path.stat().st_size})
    maintenant = datetime.now(timezone.utc).isoformat(timespec='seconds')
    rapport = {'date_utc': maintenant, 'produits_fichiers': len(fichiers), 'fichiers': fichiers, 'ventes': None, 'revenus': None}
    (SORTIES / 'etat_business.json').write_text(json.dumps(rapport, ensure_ascii=False, indent=2), encoding='utf-8')
    lignes = []
    for f in fichiers:
        # Chemin vers le depot public, jamais de contenu personnel dans le tableau.
        url = 'https://github.com/' + 'armendhajrulahu-web/money-ai-business/blob/main/' + quote(f['chemin'], safe='/')
        lignes.append('<tr><td>' + e(f['nom']) + '</td><td>' + e(f['type'].upper()) + '</td><td>' + e(round(f['taille_octets']/1024, 1)) + ' Ko</td><td><a href="' + e(url) + '" target="_blank" rel="noopener noreferrer">Ouvrir sur GitHub</a></td></tr>')
    rows = ''.join(lignes) if lignes else '<tr><td colspan="4">Aucun fichier produit compatible pour le moment.</td></tr>'
    page = '''<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Money AI Business | Tableau de bord</title><style>
:root{color-scheme:light dark}body{margin:0;font:16px system-ui,Arial;background:#edf3f9;color:#1c3048}main{max-width:1000px;margin:auto;padding:18px}header{background:#133c63;color:#fff;border-radius:18px;padding:24px}h1{font-size:clamp(24px,5vw,36px);margin:0 0 10px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin:20px 0}.card,.panel{background:#fff;border-radius:16px;padding:18px;box-shadow:0 2px 8px #10243a18}.value{font-size:29px;font-weight:bold;color:#1169a5}.tablewrap{overflow-x:auto}table{border-collapse:collapse;width:100%;min-width:520px}th,td{padding:12px;text-align:left;border-bottom:1px solid #d7e0ea}th{background:#e6eff9}input{padding:12px;font:inherit;width:100%;max-width:450px;box-sizing:border-box;border-radius:10px;border:1px solid #77889a}a{color:#075ba7}footer{margin:20px 0;font-size:14px}@media(prefers-color-scheme:dark){body{background:#101a2a;color:#ecf2fc}.card,.panel{background:#1c2c41}.value,a{color:#91caff}th{background:#293e5b}td{border-color:#40546b}input{background:#152338;color:#fff}}
</style></head><body><main><header><h1>Money AI Business</h1><p>Tableau de bord des produits numériques</p><small>État du dépôt au dernier lancement, sans données commerciales inventées.</small></header><section class="cards"><div class="card">Fichiers produits<div class="value">__TOTAL__</div></div><div class="card">Ventes<div class="value">Non connectées</div></div><div class="card">Revenus<div class="value">Non connectés</div></div></section><section class="panel"><h2>Catalogue des fichiers</h2><label for="filtre">Rechercher un fichier</label><br><input id="filtre" type="search" placeholder="Nom ou format"><p id="compteur" aria-live="polite"></p><div class="tablewrap"><table><thead><tr><th>Fichier</th><th>Format</th><th>Taille</th><th>Accès</th></tr></thead><tbody id="liste">__LIGNES__</tbody></table></div></section><section class="panel"><h2>Dernière génération</h2><p>__DATE__</p><p>Ce tableau recense des fichiers, pas des ventes ou des produits uniques. Les liens pointent vers la branche main du dépôt.</p></section><footer>Ne publiez pas de données personnelles ou de clés API dans un dépôt public. Aucune vente, publication ou opération financière n'est effectuée par ce programme.</footer></main><script>(function(){const q=document.getElementById('filtre'),rows=Array.from(document.querySelectorAll('#liste tr')),out=document.getElementById('compteur');function filtrer(){const s=q.value.trim().toLocaleLowerCase('fr');let n=0;for(const r of rows){r.hidden=!r.textContent.toLocaleLowerCase('fr').includes(s);if(!r.hidden)n++;}out.textContent=n+' ligne(s) affichée(s)';}q.addEventListener('input',filtrer);filtrer();})();</script></body></html>'''
    page = page.replace('__TOTAL__', e(len(fichiers))).replace('__LIGNES__', rows).replace('__DATE__', e(maintenant))
    (SORTIES / 'tableau_de_bord.html').write_text(page, encoding='utf-8')
    print('Tableau business créé :', len(fichiers), 'fichier(s)')

if __name__ == '__main__':
    construire()
