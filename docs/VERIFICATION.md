# Vérification de la première version

## Ajout du portefeuille financier — 20 décembre 2026

43 tests métier et 25 tests navigateur réussis, TypeScript strict et compilation Webpack de production réussis. Les contrôles financiers couvrent prix et sensibilités d’options par différences finies, comptabilité des primes/dettes/retraits, absence de double comptage, scénarios reproductibles aux deux niveaux, VaR/ES, Sharpe indéfini sans variance, appels de marge, liquidité, financements impossibles et statistiques absentes pour les trajectoires interrompues. Le navigateur vérifie allocations, inspection mensuelle, tableau des sensibilités, langues, brouillon, échec d’API puis reprise, limites serveur et affichage 375/768/1440. Axe WCAG 2 A/AA ne signale aucune violation sur la mission dans les deux thèmes. Un débordement mobile dû au sélecteur SVG du graphique a été corrigé avant le passage de la suite complète. Les six missions interactives sont maintenant couvertes par le parcours invité complet; les performances restent indépendantes du classement d’intérêts. Aucun nouveau test de connexion réelle ou de sauvegarde Supabase distante n’est revendiqué. Voir [les hypothèses du modèle financier](FINANCE.md).

## Ajout LadderLogic Grid — 15 décembre 2026

36 tests métier et la suite de 22 tests navigateur réussis, TypeScript strict et compilation Webpack de production réussis. Les trois tests navigateur d’automatisme ont ensuite été répétés avec succès après l’ajustement final des cases à cocher sur mobile. Les contrôles couvrent les deux niveaux, tri complet, filtrage des rebonds, collisions, interverrouillage, poussée trop courte, arrêt prioritaire, acquittement ignoré pendant l’arrêt, reset sans départ, retour de référence, modes de reprise incorrects, blocage borné et conservation des intérêts. Le journal défilant a été rendu accessible au clavier puis vérifié par défilement natif; Axe WCAG 2 A/AA n’a détecté aucune violation dans les deux thèmes. Les langues, le brouillon, la panne d’API et la reprise, ainsi que les vues 375/768/1440 ont été vérifiés. L’API du serveur utilisateur sur 3100 a également réussi les quatre scénarios de référence. Aucun test de nouvelle connexion réelle ou sauvegarde Supabase distante n’est revendiqué. Le modèle ne constitue pas un programme PLC exécutable ni une validation de sécurité; voir [ses hypothèses](AUTOMATION.md).

## Ajout CurrentCraft — 15 décembre 2026

30 tests métier et 19 tests navigateur réussis, TypeScript strict et compilation Webpack de production réussis. Les nouveaux contrôles comparent le diviseur chargé et le filtre RC à leurs solutions analytiques, vérifient conservation du courant et bilan des puissances, courts-circuits, nœuds flottants, échauffement, limites de composants, filtrage et délai de stabilisation. Les parcours couvrent les deux niveaux, les connexions par listes et par bornes, les sondes, la courbe de démarrage, les langues, la reprise du brouillon et une panne d’évaluation suivie d’un nouvel essai. Axe WCAG 2 A/AA n’a détecté aucune violation sur le circuit dans les deux thèmes. Les vues 375/768/1440 ont été inspectées; le clic des bornes respecte leur position avec mouvement réduit. Le solveur linéaire extrait reste couvert par les tests du treillis. Aucun test de nouvelle connexion réelle ou sauvegarde Supabase distante n’est revendiqué. Le modèle reste un circuit RC idéal; voir [ses hypothèses et limites](CIRCUIT.md).

## Ajout OptiLine — 15 décembre 2026

23 tests métier et 16 tests navigateur réussis, TypeScript strict et compilation Webpack de production réussis. Le moteur industriel vérifie la conservation des 1 000 pièces, les files bornées, le blocage et l’attente, les arrêts, les cycles variables, les défauts échappés, les effectifs et le routage. Les deux niveaux disposent d’une configuration vérifiée sur les quatre cas. Le navigateur couvre les effectifs, la relecture, le contrôle qualité, le déplacement des postes au clavier, les deux thèmes/langues, la reprise du brouillon et l’échec d’API suivi d’un nouvel essai. Axe WCAG 2 A/AA n’a détecté aucune violation sur la mission industrielle; les vues 375/768/1440 ont été inspectées. La sauvegarde utilise les champs JSON facultatifs existants sans migration; aucune nouvelle vérification de connexion réelle ou de sauvegarde Supabase distante n’est revendiquée. Voir [le modèle et ses limites](FACTORY.md).

## Ajout du treillis — 15 décembre 2026

18 tests métier et 13 tests navigateur réussis, contrôle TypeScript et compilation Webpack de production réussis. Les vérifications ajoutées couvrent la résolution d’un système analytique, l’équilibre des réactions avec poids propre, les mécanismes instables, l’effet des sections, le flambement sous surcharge, les topologies invalides et le classement indépendant des performances. Le navigateur vérifie l’édition par nœuds et listes, les doublons, les quatre cas de charge, le tableau d’efforts, l’affichage des déplacements, les deux thèmes, les deux langues et la reprise du brouillon à 375/768/1440 pixels. Les tests WCAG 2 A/AA n’ont signalé aucune violation sur l’atelier de treillis. Les tests utilisent le port 3200; le serveur de l’utilisateur reste sur 3100. La nouvelle API a également été vérifiée sur ce dernier. Le modèle reste un treillis idéal statique, sans validation professionnelle ni simulation dynamique; voir [ses hypothèses](TRUSS.md). Aucun nouveau test d’authentification réelle ou de sauvegarde Supabase distante n’est revendiqué.

## Ajout LogicFlow — 15 décembre 2026

12 tests métier et 10 tests navigateur réussis, TypeScript strict valide et compilation Webpack de production réussie. La piste informatique couvre les programmes de référence bac/prépa, les boucles infinies, les collisions, les limites de structure, les registres vides et dupliqués, le budget de comparaisons, la reprise du brouillon et le classement indépendant des performances. Le parcours invité complet, le passage d’une mission, les langues, la relecture, l’échec d’évaluation suivi d’un nouvel essai et les écrans 375/768/1440 ont été vérifiés. Axe n’a détecté aucune violation WCAG 2 A/AA sur la mission en vue liste; le canevas Blockly utilise cette vue comme alternative clavier. Les tests désactivent Gemini et ne créent aucune donnée Supabase. Voir [LogicFlow](LOGICFLOW.md) pour les règles et les limites de cette première piste. Les contrôles de connexion réelle listés ci-dessous ne sont pas déclarés comme nouvellement exécutés.

Date : 16 novembre 2026. Les tests utilisent des profils fictifs et aucun compte étudiant réel.

Mise à jour après connexion des services : Gemini a répondu via le véritable endpoint du chatbot; le projet Supabase dédié est créé et connecté. L’isolation RLS a été testée dans une transaction annulée, les URL locales de retour sont enregistrées et l’accès anonyme est rejeté. Voir `docs/CONNECTIONS.md`. Les contrôles Google OAuth, SMTP et connexion email réelle ci-dessous restent à effectuer.

## Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| Compilation Next.js de production avec Webpack | Réussie |
| TypeScript strict | Réussi |
| Règles métier | 7 tests réussis : solutions aux deux niveaux, entrées invalides, sécurité, inconnues, égalités, classement et corpus bilingue |
| Parcours navigateur | Profil invité, six missions, correction du retour, conservation après rechargement et changement de langue vérifiés |
| Affichage | 375, 768 et 1440 pixels sans débordement horizontal; vues de mission et chat en mode sombre inspectées |
| Accessibilité automatisée | Axe WCAG 2 A/AA sur accueil, profil et mission, dans les deux thèmes : aucune violation détectée après correction du contraste du pont |
| Clavier | Réflexion par boutons radio, activation au clavier, dialogues Radix et fermeture par Échap vérifiés |
| API | Validation, rejet d’origine étrangère, sauvegarde sans authentification et limites de taille/fréquence vérifiés |
| Adaptateur compatible | Véritable route Next.js reliée à un serveur de test compatible; contexte RAG, streaming, narration et erreurs vérifiés |
| Interruption du flux | Une sortie partielle ne devient pas un message final; question conservée pour réessayer |
| Document System Design | Référence conservée; six pages rendues avec Word et inspectées; titre isolé et note de modèle corrigés |

Les tests de fournisseur emploient un serveur local simulé, pas un véritable modèle. Ils vérifient le protocole et la circulation des données, pas la qualité du conseil. Les tests automatisés d’accessibilité ne remplacent pas une évaluation humaine complète.

## À effectuer après configuration des services

- Google AI : sélectionner un modèle autorisé, vérifier les réponses françaises et anglaises, le périmètre, les citations, les inconnues et les contradictions avec les cas de `emsi_orientation/evaluation.json`.
- Supabase : appliquer le schéma dans un projet neuf, configurer Google et SMTP, tester le lien email et les callbacks sur le domaine réel.
- Comptes A/B : créer une conversation avec A, vérifier que B ne peut ni la lire, ni la modifier, ni la supprimer, y compris avec son UUID exact. Un upsert avec l’UUID de A doit être rejeté pour B.
- Sauvegarde : importer deux fois le même brouillon, vérifier qu’une seule ligne existe, puis recharger et reprendre sur un second appareil.
- Panne : couper l’accès à Supabase après connexion, modifier le profil, vérifier le message d’erreur et le brouillon, rétablir la connexion et réessayer.
- Déconnexion : vérifier que les messages, le champ de saisie, l’historique et le brouillon privé disparaissent, y compris pendant une réponse.
- Suppression : supprimer pendant une sauvegarde en cours, puis vérifier que la ligne n’est pas recréée.
- Vercel : configurer `APP_URL`, les callbacks et Redis; vérifier les vraies fonctions de production et l’arrêt du flux. Vérifier les budgets sur le compte du fournisseur.
- Accessibilité manuelle : lecteurs d’écran, zoom navigateur à 200 %, navigation complète au clavier et relecture des deux langues.
- Pédagogie : faire relire les six défis, leurs niveaux et la formulation du bilan par un conseiller avant une ouverture à de vrais étudiants.

## Commandes

```powershell
npm ci
npm run typecheck
npm test
npm run test:e2e
npx playwright test --config tests/provider.config.ts
npm run build -- --webpack
```

L’accès réseau restreint empêchait le téléchargement initial des dépendances dans le sandbox; l’installation autorisée a été réalisée via npm. Turbopack ne pouvait pas lancer son processus CSS dans cet environnement; la compilation Webpack passe. Le renderer documentaire fourni ne trouvait pas LibreOffice : le même modèle et le document final ont été exportés en lecture seule par Word, puis rasterisés pour inspection. Ces limites d’environnement ne sont pas des validations des services externes.
