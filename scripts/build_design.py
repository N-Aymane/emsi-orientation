"""Build with the bundled document Python runtime; reference remains byte-identical."""
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
from io import BytesIO
from copy import copy
from lxml import etree as E
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
REF=Path(r'C:\Users\ayman\.codex\plugins\cache\openai-curated-remote\openai-templates\0.1.1\skills\artifact-template-system-design\assets\reference.docx')
OUT=ROOT/'docs'/'System Design EMSI Orientation.docx'
OUT.parent.mkdir(exist_ok=True)
raw=REF.read_bytes(); digest=sha256(raw).hexdigest()
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with ZipFile(REF) as z:
 root=E.fromstring(z.read('word/document.xml')); ps=root.xpath('//w:p',namespaces=ns)
 data={
 8:'EMSI Orientation',9:'Architecture de la plateforme',20:'STATUT',21:'Implémentation initiale',23:'RESPONSABLE',24:'Équipe du projet',26:'MISE À JOUR',27:'16 novembre 2026',29:'Auteur',30:'Équipe du projet avec Codex',31:'Relecture',32:'Conseiller pédagogique à désigner',33:'Documents liés',34:'README.md et docs/VERIFICATION.md',35:'Périmètre',36:'Parcours bilingue, missions, bilan, chatbot RAG et sauvegarde privée',
 37:'1.  Synthèse',38:'La plateforme aide les lycéens et étudiants en préparatoire à explorer six filières EMSI. Un parcours de 15 à 20 minutes relie des missions interactives, une réflexion personnelle et un bilan expliqué. Le chatbot répond aux questions sur les formations et les matières à partir de passages documentaires.',
 39:'Next.js sur Vercel fournit l’interface et les API. Un fournisseur IA externe assure la génération; Supabase fournit les comptes et la sauvegarde. Les jeux restent disponibles sans service IA. Le classement repose sur les intérêts déclarés, jamais sur une prédiction de réussite.',
 41:'2.  Objectifs et limites',42:'Objectifs',43:'Hors périmètre',44:'Explorer les six filières dans les deux langues',45:'Diagnostiquer des aptitudes ou une personnalité',46:'Préserver les retours même en cas de panne IA',47:'Garantir une admission, un emploi ou un salaire',48:'Sauvegarder après connexion et action explicite',49:'Collecter automatiquement des dialogues pour entraîner',50:'Remplacer le modèle sans modifier les missions',51:'Servir les poids du modèle dans une fonction Vercel',
 53:'3.  Contexte et problème',54:'La base disponible contient six fiches, des informations pratiques datées et un registre de sources. Les programmes, tarifs et campus peuvent changer. Les données inconnues et les contradictions doivent donc rester visibles; le contenu marketing ne constitue pas une preuve d’insertion professionnelle.',55:'Les calculs des missions et le classement sont indépendants du modèle. Le RAG ajoute des passages au contexte de génération. Les définitions générales sont identifiées séparément des faits EMSI. Un invité conserve son brouillon local; la sauvegarde distante exige un compte authentifié.',
 56:'4.  Architecture proposée',59:'Figure 1. Architecture de la plateforme EMSI Orientation.',61:'Composants principaux',63:'Composant',64:'Responsabilité',65:'Stockage',66:'En cas de panne',
 67:'Interface Next.js',68:'Profil, missions, conversation et bilan FR/EN',69:'Brouillon navigateur',70:'Choix conservés, erreur contextualisée',
 71:'Évaluation et classement',72:'Contraintes des jeux et intérêts déclarés',73:'Règles versionnées',74:'Rejeter les entrées invalides',
 75:'RAG et génération',76:'Rechercher cinq passages, diffuser les réponses',77:'Corpus JSON et fournisseur IA',78:'Interruption explicite, question conservée',
 79:'Auth et conversations',80:'Google, email et sauvegardes privées',81:'Supabase PostgreSQL avec RLS',82:'Brouillon local et nouvelle tentative',
 83:'Limitation et exploitation',84:'Limiter les appels sans journaliser leur contenu',85:'Redis en production',86:'Refuser les API si non configuré',
 89:'5.  Cycle d’une requête',90:'Le navigateur transmet un profil, un message et les retours de missions.',91:'La route contrôle l’origine, le budget et le contrat Zod; les sauvegardes vérifient l’utilisateur.',92:'Le serveur charge le corpus, le modèle configuré et les intérêts calculés.',93:'La recherche lexicale bilingue sélectionne les passages; la génération reste dans le périmètre orientation.',94:'Aucun archivage serveur n’est requis pour un invité. Le navigateur conserve son brouillon.',95:'La réponse est diffusée en NDJSON. Le fournisseur est interrompu après 45 secondes, sans nouvelle tentative automatique.',96:'Une réponse complète est ajoutée à la conversation. Une erreur ne devient jamais une fausse réponse de conseiller.',
 98:'6.  API et contrats de données',99:'Contrat de conversation',101:'Champ',102:'Type',103:'Requis',104:'Description',105:'id',106:'UUID',107:'Oui',108:'Identité stable pour importer une seule fois',109:'profile',110:'Objet',111:'Oui',112:'Langue, niveau et contexte facultatif',113:'attempts',114:'Liste',115:'Oui',116:'Six domaines, réponses et autoévaluation',117:'messages',118:'Liste',119:'Oui',120:'Messages bornés et références consultées',121:'report',122:'Objet ou null',123:'Oui',124:'Pistes, réserves et activités à essayer',125:'stage',126:'Énumération',127:'Oui',128:'Profil, missions ou bilan',129:'versions',130:'Objet',131:'Oui',132:'Versions du corpus, missions et modèle',
 134:'Garanties du contrat',136:'Les réponses de missions sont validées avant le calcul pédagogique.',137:'Une conversation garde son UUID pour les écritures successives.',138:'Le classement ignore le résultat technique et conserve les égalités.',139:'Les citations renvoient au registre; une source consultée ne valide pas toute la réponse.',140:'Les contrats versionnés sont définis dans ',141:'lib/contracts.ts. Les routes exposent chat, évaluation, bilan et conversations.',
 143:'7.  Cohérence et répétition',145:'Les règles pures permettent de reproduire les évaluations. La sauvegarde automatique est différée et ses écritures sont sérialisées côté client. La première version applique la dernière écriture pour une conversation modifiée depuis plusieurs appareils; elle ne propose pas de collaboration simultanée.',146:'Scénario',147:'Comportement attendu',148:'Justification',149:'Import répété',150:'Upsert avec le même UUID',151:'Pas de copie supplémentaire',152:'Sauvegarde indisponible',153:'Conserver le brouillon et afficher une erreur',154:'La progression reste récupérable',155:'Flux IA interrompu',156:'Ne pas ajouter de réponse finale incomplète',157:'La question reste disponible pour réessayer',158:'Changement de modèle',159:'Configuration serveur et nouveau déploiement',160:'Missions et corpus restent compatibles',
 162:'8.  Sécurité et confidentialité',164:'Chaque sauvegarde appartient à un utilisateur vérifié. Les politiques RLS limitent lecture, écriture et suppression à ce propriétaire.',165:'Ne pas demander de données sensibles inutiles. Les questions sont envoyées au fournisseur IA choisi; aucun texte de conversation n’est journalisé par l’application.',166:'Les clés IA et Redis restent côté serveur. La clé Supabase publique n’accorde aucun accès aux conversations invitées.',167:'Les routes limitent les volumes et les appels. Aucun endpoint public ne peut choisir une URL de fournisseur arbitraire.',168:'La déconnexion retire la copie locale privée. L’utilisateur peut supprimer ses sauvegardes; aucun usage pour le fine-tuning n’est activé par défaut.',
 171:'9.  Préparation à l’exploitation',172:'Signal',173:'Contrôle de lancement',174:'Responsable',175:'Priorité',176:'Parcours invité',177:'Six missions et bilan testés',178:'Équipe projet',179:'Requis',180:'Réponses IA',181:'Tester le vrai fournisseur et les interruptions',182:'Équipe projet',183:'Requis',184:'Auth et isolation',185:'Vérifier deux comptes et les liens email',186:'Équipe projet',187:'Requis',188:'Configuration',189:'Origine, clés et Redis disponibles',190:'Équipe projet',191:'Requis',192:'Récupération',193:'Tester suppression et panne de sauvegarde',194:'Équipe projet',195:'Requis',196:'Déploiement : prévisualisation Vercel, configuration des services, tests réels puis ouverture limitée. Aucun SLO mesuré ni validation pédagogique n’est revendiqué avant ces étapes.',
 198:'10.  Alternatives étudiées',201:'Alternative',202:'Avantage envisagé',203:'Motif du choix actuel',204:'Fine-tuning immédiat',205:'Adapter le style de conseil',206:'Les dialogues revus ne sont pas encore disponibles',207:'Base vectorielle',208:'Recherche sémantique sur grand corpus',209:'Le corpus initial reste petit et structuré',210:'Connexion obligatoire',211:'Reprise directe sur plusieurs appareils',212:'Le parcours doit rester accessible comme invité',213:'Modèle local uniquement',214:'Contrôle des poids et du matériel',215:'Le site public doit fonctionner sans dépendre du PC',
 217:'11.  Points à confirmer avant lancement',218:'Configurer le modèle disponible sur le compte API et mesurer ses réponses.',219:'Configurer Google, SMTP et Supabase, puis vérifier les politiques avec deux comptes.',220:'Confirmer les données de rentrée, la disponibilité locale et les tarifs auprès d’EMSI.',221:'Faire relire les missions et la formulation du bilan par un conseiller pédagogique.',
 223:'12.  Décision et prochaines étapes',224:'Commencer avec l’API et le RAG. Conserver le calcul des intérêts indépendant du modèle. Après validation pédagogique et technique, tester un modèle adapté derrière l’interface compatible. Le code, les tests et les instructions sont livrés; le lancement dépend de la configuration des comptes externes.',225:'Jalon',226:'Livrable',227:'Critère de sortie',228:'M1',229:'Parcours local et missions bilingues',230:'Tests des règles et du parcours réussis',231:'M2',232:'Chatbot et comptes configurés',233:'Vrais appels IA et sauvegardes privées vérifiés',234:'M3',235:'Prévisualisation Vercel',236:'Vérification mobile et revue pédagogique',237:'M4',238:'Évolution vers modèle adapté',239:'Évaluation indépendante au moins équivalente'
 }
 for i,text in data.items():
  ts=ps[i].xpath('.//w:t',namespaces=ns)
  if not ts: raise RuntimeError(f'No text slot {i}')
  ts[0].text=text
  for t in ts[1:]:t.text=''
 # Keep the alternatives heading with its table, matching the reference page 6.
 ppr=ps[198].find('w:pPr',namespaces=ns)
 if ppr is None:ppr=E.SubElement(ps[198],'{'+ns['w']+'}pPr')
 E.SubElement(ppr,'{'+ns['w']+'}pageBreakBefore')
 # New diagram, keeping the reference image relationship and frame.
 original=Image.open(BytesIO(z.read('word/media/image1.png')))
 w,h=original.size
 im=Image.new('RGB',(w,h),'#f5f9fc');d=ImageDraw.Draw(im)
 font_path=r'C:\Windows\Fonts\arial.ttf'
 font=ImageFont.truetype(font_path,max(12,int(w/70)))
 title_font=ImageFont.truetype(font_path,max(16,int(w/55)))
 d.rectangle((0,0,w,int(h*.15)),fill='#0b2b4b');d.text((int(w*.035),int(h*.045)),'EMSI Orientation | Application et services',font=title_font,fill='white')
 def box(x,y,bw,bh,title,sub):
  x,y,bw,bh=[int(v) for v in (x*w,y*h,bw*w,bh*h)]
  d.rectangle((x,y,x+bw,y+bh),outline='#526f88',width=2,fill='#ffffff')
  d.text((x+12,y+12),title,font=font,fill='#0b2b4b')
  d.multiline_text((x+12,y+42),sub,font=font,fill='#526f88',spacing=8)
 def arrow(x1,y1,x2,y2):
  a,b,c,e=int(x1*w),int(y1*h),int(x2*w),int(y2*h);d.line((a,b,c,e),fill='#416b8f',width=3)
  if abs(c-a)>abs(e-b):d.polygon([(c,e),(c-10,e-6),(c-10,e+6)],fill='#416b8f')
  else:d.polygon([(c,e),(c-6,e-10),(c+6,e-10)],fill='#416b8f')
 box(.035,.25,.21,.23,'Navigateur','Profil et missions\nBrouillon local')
 box(.30,.25,.23,.23,'API Next.js sur Vercel','Validation et classement\nRecherche documentaire')
 box(.59,.25,.18,.23,'Adaptateur IA','Google ou endpoint\ncompatible')
 box(.82,.25,.145,.23,'Modèle externe','Réponse\nen streaming')
 arrow(.245,.36,.30,.36);arrow(.53,.36,.59,.36);arrow(.77,.36,.82,.36)
 box(.30,.64,.23,.22,'Corpus versionné','Faits EMSI et sources\nGlossaire général FR/EN')
 box(.59,.64,.18,.22,'Supabase','Auth Google/email\nConversations avec RLS')
 box(.82,.64,.145,.22,'Redis','Limitation\ndes appels')
 arrow(.415,.48,.415,.64);arrow(.53,.46,.59,.72);arrow(.72,.48,.89,.64)
 buf=BytesIO();im.save(buf,format='PNG')
 changes={'word/document.xml':E.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True),'word/media/image1.png':buf.getvalue()}
 footnotes=E.fromstring(z.read('word/footnotes.xml'))
 for text in footnotes.xpath('//w:t',namespaces=ns):text.text=' Un intérêt déclaré décrit une préférence actuelle et ne mesure ni aptitude ni probabilité de réussite.'
 changes['word/footnotes.xml']=E.tostring(footnotes,xml_declaration=True,encoding='UTF-8',standalone=True)
 changes['word/_rels/document.xml.rels']=z.read('word/_rels/document.xml.rels').replace(b'https://example.com/system-design/contracts',b'../lib/contracts.ts')
 for name in z.namelist():
  if name.startswith('word/footer') and name.endswith('.xml'):
   xml=z.read(name).replace(b'[Organization Name]',b'EMSI Orientation')
   if xml!=z.read(name):changes[name]=xml
 with ZipFile(OUT,'w') as target:
  for entry in z.infolist():target.writestr(copy(entry),changes.get(entry.filename,z.read(entry.filename)))
 with ZipFile(OUT) as target:
  changed=[name for name in z.namelist() if z.read(name)!=target.read(name)]
 assert set(changed)<=set(changes)
 assert sha256(REF.read_bytes()).hexdigest()==digest
 (ROOT/'.artifacts'/'artifact.md').write_text(f'''# Template execution contract
Reference: {REF}
SHA256: {digest}
Reference render: .artifacts/reference-page-1.png through reference-page-6.png (6 pages)
Sections: 1 portrait Letter 8.5 x 11 inches. Margins L/R/T .70 inches, B .62. Different first page enabled.
Preserve styles, direct formatting, blue table headers and alternating pale blue rows, numbering, header/footer and page furniture. Template uses Helvetica Neue with its existing substitutions; no generic design system applied.
Editable slots: text paragraphs enumerated in scripts/build_design.py, architecture diagram image in existing frame, organisation text in footer.
Permitted changes: document.xml text nodes and image1.png, footer organisation, meaningful footnote and contract link. One explicit page break keeps heading 10 with its table on page 6. No section, table grid, list, theme or style changes.
Diagram is a newly authored architecture diagram, not a modified template image. Body and metadata are French; first page handwritten system label follows retained reference styling.
Renderer: packaged render_docx.py could not find LibreOffice. Installed Word exported a read-only reference to PDF; pdftoppm rasterized it. Use same fallback for final visual QA.
Preservation check passed: {changed}
''',encoding='utf-8')
 print(OUT)
