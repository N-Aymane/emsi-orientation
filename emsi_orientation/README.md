# Base française pour une application d’orientation EMSI

Recherche effectuée le **16 novembre 2026**. Ce dossier livre une base structurée et une recommandation technique. Il ne contient pas encore une application ni un modèle entraîné.

## Données livrées

- `programmes.json` : six filières, compétences, thèmes, outils, options et débouchés publiés. Les hypothèses d’intérêts sont explicitement éditoriales.
- `informations_pratiques.json` : cursus, villes, frais publiés, bourse, incertitudes et deux exemples documentaires d’accréditation.
- `sources.json` : liens primaires et date de consultation.
- `rag_documents.jsonl` : six synthèses factuelles à indexer pour la recherche documentaire.
- `questionnaire.json` : seize questions pour découvrir les intérêts et contraintes.
- `evaluation.json` : douze cas pour contrôler les réponses avant et après adaptation.
- `build_dataset.py` : reconstruction locale sans dépendances externes.

Les données sont des synthèses françaises issues des pages consultées, et non une copie du site. La collecte a été réalisée avec l’outil de recherche web : l’accès réseau de Python dans cet environnement ne fonctionnait pas. Le script reconstruit la version vérifiée; il ne prétend pas actualiser automatiquement les sources.

## Ce que les sources permettent d’affirmer

L’EMSI présente six filières : génie civil et BTP, génie industriel, informatique et réseaux, génie électrique et systèmes intelligents, automatisme et informatique industrielle, génie financier. Voir les liens par fiche dans `sources.json`.

Le génie civil couvre notamment les structures, les sols, l’eau et les chantiers. Le génie industriel concerne notamment la production, la logistique, la maintenance et la qualité. L’automatisme met davantage l’accent sur le contrôle des machines; le génie électrique sur l’électricité et l’énergie. Ces domaines se recouvrent : l’entretien doit explorer les activités préférées, et pas seulement un intitulé.

Le site mentionne Casablanca, Rabat, Marrakech, Tanger, Fès et Agadir. Il comporte une contradiction entre 20 et 21 sites : le nombre exact reste indéterminé dans la base. La liste des villes ne prouve pas que chaque filière est proposée sur chaque campus. [Campus](https://emsi.ma/campus/), [Accueil](https://emsi.ma/).

La page des frais affiche 40 500 MAD de scolarité par an en préparatoire, 44 100 en cycle ingénieur et 3 000 d’inscription annuelle. L’année d’application n’est pas précisée : confirmer par devis avant toute décision. Les totaux arithmétiques sont donc 43 500 et 47 100 MAD, hors coûts de vie non documentés. La page décrit une bourse de mérite sans en préciser ici le montant. [Frais et financement](https://emsi.ma/frais-et-financement/).

Le registre du ministère contient notamment des entrées GI à Rabat et IIR à Casablanca pour 2024/2025–2026/2027. Cela ne suffit pas à certifier tous les campus et toutes les années. Les préparatoires et les cycles ingénieurs ont des entrées distinctes. [Liste ministérielle](https://www.enssup.gov.ma/storage/enssup_prive_etudiant/Liste%20des%20fili%C3%A8res%20accr%C3%A9dit%C3%A9es%20des%20universit%C3%A9s%20priv%C3%A9es.pdf).

## Informations encore nécessaires

| Information | État et moyen de compléter |
|---|---|
| Filière × campus × rentrée | Obtenir une matrice officielle auprès des admissions |
| Admission, séries de bac, seuils, passerelles, dates | Obtenir les règles datées; aucune règle inventée dans la base |
| Maquettes semestrielles, heures, crédits, langues | Demander les documents pédagogiques actualisés |
| Accréditation et reconnaissance | Vérifier les textes applicables par établissement, filière et période, avec leurs modifications |
| Bourses et tarifs de la rentrée visée | Confirmer montants, conditions et frais additionnels |
| Salaire et insertion | Collecter enquêtes datées avec effectifs, méthode et région; aucune promesse issue du marketing |
| Métiers au Maroc | Ajouter des fiches métiers et des offres publiques datées; distinguer exigences d’emploi et programme scolaire |
| Préférences des étudiants | Entretiens volontaires et anonymisés, avec retour sur les recommandations |
| Qualité du conseil | Validation par conseillers, enseignants et étudiants; suivi des changements d’intérêt |

Cette base couvre les informations publiques centrales pour démarrer. Elle ne prétend pas extraire « tout Internet » ni fournir des données personnelles d’étudiants. Les valeurs inconnues restent `null` et doivent rester inconnues dans les réponses.

## Modèle recommandé

**Je commencerais par `Qwen/Qwen3-8B` pour une première adaptation textuelle avec QLoRA.** C’est un choix pratique sous l’hypothèse d’un projet étudiant avec ressources limitées : modèle dense d’environ 8 milliards de paramètres, licence Apache 2.0, fonctionnement multilingue et mode sans raisonnement explicite pour les échanges ordinaires. Le choix est une recommandation d’ingénierie, pas le résultat d’un benchmark EMSI. [Fiche officielle](https://huggingface.co/Qwen/Qwen3-8B).

| Candidat vérifié | Intérêt pour ce projet | Décision |
|---|---|---|
| Qwen3-8B | Texte, taille raisonnable, contrôle du mode de réponse, Apache 2.0 | Point de départ pour l’adaptation |
| Ministral-3-8B-Instruct-2512 | Français et arabe annoncés, JSON et fonctions, Apache 2.0, vision | Comparateur prioritaire pour la qualité des conseils en français |
| Qwen3.5-9B | Modèle plus récent dans cette sélection, texte et image, Apache 2.0 | Comparateur si la pile d’entraînement et le matériel le permettent |

[Ministral officiel](https://huggingface.co/mistralai/Ministral-3-8B-Instruct-2512), [Qwen3.5 officiel](https://huggingface.co/Qwen/Qwen3.5-9B).

Une génération plus récente ou un score général supérieur ne démontre pas une meilleure orientation. Faire passer les mêmes scénarios aux trois modèles, avec le même contexte documentaire et le même budget de sortie. Le français marocain et la darija doivent être évalués séparément; le multilinguisme annoncé ne garantit pas leur qualité.

Pour un 8B, les poids seuls représentent approximativement 16 Go en 16 bits et 4 Go en 4 bits, avant surcoûts. Pour QLoRA à contexte court, prévoir comme point de départ une carte NVIDIA de 24 Go; 16 Go peut demander des réglages plus restrictifs. Ce sont des estimations à mesurer, pas une garantie de compatibilité. Le matériel disponible n’a pas été inspecté.

## Architecture et adaptation

1. Recueillir niveau, activités aimées, expériences, matières, villes et budget avec le questionnaire.
2. Identifier deux ou trois pistes à explorer, en séparant intérêts, préparation et contraintes. Aucun score ne doit être présenté comme une probabilité de réussite.
3. Rechercher les fiches pertinentes et joindre leurs sources au contexte du modèle : c’est le RAG, une recherche documentaire avant la réponse.
4. Le modèle explique les pistes, leurs différences, les incertitudes et une prochaine activité à essayer. Il cite les pages justificatives.
5. Après une première évaluation, adapter le modèle sur des dialogues revus pour améliorer questions, ton, structure, citations et traitement des inconnues.

Les faits changeants restent dans la base documentaire. Les six fiches seules ne constituent pas un jeu suffisant pour apprendre à conseiller. Constituer progressivement, comme objectif de travail, 500 à 2 000 dialogues de qualité revus par un conseiller : profils indécis, comparaisons, contraintes financières, parcours atypiques et informations absentes. C’est une cible de collecte, sans garantie de performance. Distinguer les exemples synthétiques des échanges réels anonymisés.

Format d’un exemple : messages système/utilisateur/assistant, contexte documentaire daté, identifiants des sources, validation humaine et identifiant du scénario. Évaluer avec contexte documentaire aussi, pour garder les conditions proches de l’app. Séparer entraînement, validation et test par personne et famille de scénario; éviter les simples paraphrases réparties entre ensembles.

Pour une première expérience : QLoRA 4 bits, LoRA rang 16 ou 32, contexte 2 048 à 4 096 tokens, petit batch avec accumulation, taux autour de 1e-4 et 1 à 3 époques avec arrêt selon validation. Ces paramètres sont des points de départ à ajuster. Entraîner sur les réponses de l’assistant, vérifier le masque de perte et le format de conversation. Utiliser Transformers, PEFT et TRL compatibles et figer les versions après un essai réussi. [Documentation SFT](https://huggingface.co/docs/trl/sft_trainer).

Comparer le modèle original avec RAG au modèle adapté avec le même RAG. Mesurer les affirmations soutenues par les sources, citations correctes, données inventées, traitement des inconnues, pertinence des questions, clarté du français, temps de réponse et mémoire. Les douze cas livrés sont un début; élargir le test indépendant avant une utilisation réelle. Une adaptation qui augmente les inventions doit être rejetée.

## Exemple de comportement attendu

Un étudiant aime les ponts et l’organisation : présenter GC et GI comme pistes, demander s’il préfère dimensionner un ouvrage ou améliorer un flux de production, puis proposer une petite activité dans chaque domaine. Vérifier ensuite la disponibilité locale et les conditions d’accès. Cette règle de conseil est une proposition produit à faire valider, pas une conclusion psychométrique.

## Actualisation

Conserver pour chaque fait : source, date de consultation, période d’application et statut. Pour une prochaine collecte, découvrir les pages officielles, retirer menus et doublons, extraire les champs, comparer les changements puis faire vérifier les tarifs, admissions et accréditations. Ne pas remplacer automatiquement une donnée contradictoire. Conserver les exemples d’entraînement distincts des faits et du jeu d’évaluation.

Reconstruction : `python emsi_orientation/build_dataset.py` depuis le dossier parent.
