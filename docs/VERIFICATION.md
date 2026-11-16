# Vérification de la première version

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
