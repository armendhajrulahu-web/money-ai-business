#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MONEY AI BUSINESS V2: create one polished Excel template per day, no sales."""
from pathlib import Path
from datetime import datetime, timezone
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.chart import BarChart, Reference
from openpyxl.worksheet.datavalidation import DataValidation

PRODUCTS = [
    ('budget-familial','Budget familial','Finances personnelles',['Date','Categorie','Description','Entree CHF','Sortie CHF','Solde CHF']),
    ('projets-personnels','Suivi de projets','Organisation',['Projet','Tache','Priorite','Echeance','Statut','Notes']),
    ('inventaire-maison','Inventaire maison','Vie quotidienne',['Objet','Piece','Quantite','Valeur unitaire CHF','Valeur totale CHF','Notes']),
    ('publications','Calendrier de publications','Marketing',['Date','Canal','Sujet','Format','Statut','Notes']),
    ('budget-evenement','Budget evenement','Evenements',['Poste','Budget CHF','Depense CHF','Ecart CHF','Statut','Notes']),
    ('revisions','Planning de revisions','Education',['Matiere','Sujet','Duree prevue min','Duree realisee min','Progression %','Notes']),
    ('repas-semaine','Planificateur de repas','Vie quotidienne',['Jour','Repas','Ingredients','Quantite','A acheter','Notes']),
]
BLUE='153653'; TEAL='087E8B'; PALE='E9F4F5'

def make_book(product, dest):
    slug,title,category,headers=product
    wb=Workbook(); ws=wb.active;ws.title='Saisie'; ws.sheet_view.showGridLines=False
    ws.merge_cells('A1:F1');ws['A1']=title;ws['A1'].font=Font(size=20,bold=True,color='FFFFFF');ws['A1'].fill=PatternFill('solid',fgColor=BLUE);ws.row_dimensions[1].height=35
    ws.merge_cells('A2:F2');ws['A2']='Modele a completer | cellules bleues = saisie | calculs automatiques en noir';ws['A2'].font=Font(color='607080',italic=True)
    for col,label in enumerate(headers,1):
        cell=ws.cell(4,col,label);cell.fill=PatternFill('solid',fgColor=TEAL);cell.font=Font(color='FFFFFF',bold=True);cell.alignment=Alignment(wrap_text=True)
    ws.row_dimensions[4].height=32;ws.freeze_panes='A5';ws.auto_filter.ref='A4:F104'
    for c in 'ABCDEF':ws.column_dimensions[c].width=23
    ws.column_dimensions['C'].width=32;ws.column_dimensions['F'].width=32
    for r in range(5,105):
        for c in range(1,7):
            cell=ws.cell(r,c);cell.fill=PatternFill('solid',fgColor='FFFFFF' if r%2 else PALE)
            cell.font=Font(color='1261A0' if c!=5 else '000000')
        if slug=='budget-familial':
            ws.cell(r,6,f'=IF(COUNTA(A{r}:E{r})=0,"",SUM(D$5:D{r})-SUM(E$5:E{r}))')
        elif slug=='inventaire-maison':
            ws.cell(r,5,f'=IF(OR(C{r}="",D{r}=""),"",C{r}*D{r})')
        elif slug=='budget-evenement':
            ws.cell(r,4,f'=IF(OR(B{r}="",C{r}=""),"",B{r}-C{r})')
        elif slug=='revisions':
            ws.cell(r,5,f'=IF(OR(C{r}="",C{r}=0,D{r}=""),"",MIN(1,D{r}/C{r}))');ws.cell(r,5).number_format='0%'
    if slug in ('projets-personnels','publications'):
        dv=DataValidation(type='list',formula1='"A faire,En cours,Termine"');ws.add_data_validation(dv);dv.add('E5:E104')
    info=wb.create_sheet('Tableau de bord');info.sheet_view.showGridLines=False
    info['A1']='TABLEAU DE BORD';info['A1'].font=Font(size=19,bold=True,color=BLUE)
    info['A3']='Lignes renseignees';info['B3']='=COUNTA(Saisie!A5:A104)'
    info['A5']='Indicateur';info['B5']='Valeur'
    if slug=='budget-familial':
        info['A6']='Entrees CHF';info['B6']='=SUM(Saisie!D5:D104)';info['A7']='Sorties CHF';info['B7']='=SUM(Saisie!E5:E104)';info['A8']='Solde CHF';info['B8']='=B6-B7'
    elif slug=='inventaire-maison':info['A6']='Valeur totale CHF';info['B6']='=SUM(Saisie!E5:E104)'
    elif slug=='budget-evenement':info['A6']='Budget CHF';info['B6']='=SUM(Saisie!B5:B104)';info['A7']='Depenses CHF';info['B7']='=SUM(Saisie!C5:C104)';info['A8']='Reste CHF';info['B8']='=B6-B7'
    elif slug=='revisions':info['A6']='Minutes prevues';info['B6']='=SUM(Saisie!C5:C104)';info['A7']='Minutes realisees';info['B7']='=SUM(Saisie!D5:D104)'
    else:info['A6']='Elements saisis';info['B6']='=COUNTA(Saisie!A5:A104)'
    for col in ('A','B'):info.column_dimensions[col].width=28
    for row in (5,):
        for cell in info[row][:2]:cell.fill=PatternFill('solid',fgColor=TEAL);cell.font=Font(color='FFFFFF',bold=True)
    if slug in ('budget-familial','budget-evenement','revisions'):
        chart=BarChart();chart.title='Synthese';chart.add_data(Reference(info,min_col=2,min_row=6,max_row=7),titles_from_data=False);chart.set_categories(Reference(info,min_col=1,min_row=6,max_row=7));info.add_chart(chart,'D5')
    guide=wb.create_sheet('Instructions');guide['A1']='Guide utilisateur';guide['A1'].font=Font(size=18,bold=True,color=BLUE)
    guide['A3']='1. Remplir uniquement les champs de la feuille Saisie.'
    guide['A4']='2. Les cellules calculees se mettent a jour dans Excel.'
    guide['A5']='3. Consulter le tableau de bord pour la synthese.'
    guide['A7']='Brouillon a verifier et enrichir avant toute vente.'
    guide.column_dimensions['A'].width=90
    wb.save(dest)

def main():
    today=datetime.now(timezone.utc).date();p=PRODUCTS[today.toordinal()%len(PRODUCTS)]
    folder=Path('produits');folder.mkdir(exist_ok=True)
    path=folder/(p[0]+'.xlsx')
    if not path.exists():make_book(p,path)
    card=folder/(p[0]+'-fiche.md')
    if not card.exists():card.write_text('# '+p[1]+'\n\nCategorie : '+p[2]+'\n\nProduit : classeur Excel avec saisie, formules, tableau de bord et instructions.\n\nPrix : a tester, aucune demande verifiee.\n\nStatut : brouillon non publie.\n',encoding='utf-8')
    lines=['# MONEY AI BUSINESS V2 - Catalogue','',f'Derniere mise a jour : {today.isoformat()}','','Brouillons non publies, aucune vente realisee.','']
    for f in sorted(folder.glob('*-fiche.md')):lines.append(f'- [{f.stem}](produits/{f.name})')
    Path('catalogue.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print('Produit prepare :',path)
if __name__=='__main__':main()
