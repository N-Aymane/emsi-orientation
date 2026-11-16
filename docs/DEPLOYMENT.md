# Déploiement initial

Production publique : https://emsi-orientation.vercel.app

Dépôt privé : https://github.com/N-Aymane/emsi-orientation

- Projet Vercel : `emsi-orientation`, lié à la branche GitHub `main`.
- Région des fonctions : Paris (`cdg1`), Node.js 24.
- Gemini et Supabase configurés par variables chiffrées dans l’environnement de production. Aucune clé privée dans Git.
- Protection Vercel : prévisualisations protégées; production publique après accord explicite du propriétaire.
- Supabase Site URL : `https://emsi-orientation.vercel.app`.
- Callbacks autorisés : `https://emsi-orientation.vercel.app/auth/callback` et `http://localhost:3000/auth/callback`.
- Favicon : SVG, ICO multi-tailles et icône Apple, dérivés de la boussole Phosphor déjà utilisée dans l’interface.

## Vérifications en production

La page, le favicon et `/api/config` répondent avec HTTP 200. Une mission de génie civil a été évaluée correctement via l’API publique. Le chatbot a fourni une véritable réponse Gemini 2.5 Flash sur la géotechnique, avec ses références documentaires et un flux terminé.

La limitation distribuée réutilise Supabase au lieu d’exiger un compte Redis. Les compteurs restent dans le schéma privé et la RPC exige un secret applicatif distinct. Un appel avec un faux secret est rejeté sans écriture. Le plafond de 30 requêtes par minute a été vérifié en transaction annulée. Les tables privées sans politique RLS et la RPC `SECURITY DEFINER` peuvent apparaître dans les avis automatiques : leur restriction est intentionnelle, avec droits de table révoqués, `search_path` vide et validation du secret avant toute écriture.

Google OAuth et SMTP de production restent à configurer pour une ouverture à tous les étudiants. La clé Gemini partagée dans le chat doit être remplacée dans Google AI Studio et mise à jour dans Vercel et la configuration locale. `RATE_LIMIT_SECRET` est un secret indépendant et n’a pas à être remplacé lors d’une rotation de la clé Gemini.
