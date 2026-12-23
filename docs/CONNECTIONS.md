# Connexions actives

Configuration locale effectuée le 16 novembre 2026. Les clés restent dans `.env.local`, exclu de Git.

## Gemini

- Fournisseur : Google Gemini.
- Modèle configuré localement et en production : `gemini-4-hydrogen`.
- Le 16 novembre, `gemini-2.5-flash` avait été vérifié par un vrai appel de génération puis par `/api/chat` avec une question sur la géotechnique : réponse complète, références documentaires et flux terminé.
- Les essais de génération avec `gemini-3.8-flash` avaient expiré. La disponibilité de Gemini 4 Hydrogen dépend de l'accès accordé à la clé API actuelle.
- Le 23 décembre, l'API a confirmé l'accès au modèle `gemini-4-hydrogen` (HTTP 200 pour ses métadonnées). Après des délais dépassés et une erreur HTTP 503, une génération en français a réussi avec le niveau de réflexion `low` en 2,5 secondes. Le graphe utilise ce réglage pour le chat et le bilan sous Gemini 4 Hydrogen.
- Les trois parcours LangGraph ont également produit des réponses avec ce modèle sur Vercel. Des échecs intermittents ont motivé une tentative supplémentaire pour les erreurs réessayables et un budget de 4 096 jetons pour la réflexion et la réponse, dans les délais existants.
- Remplacer la clé partagée dans le chat dans Google AI Studio, puis mettre à jour `AI_API_KEY` dans `.env.local`. Ne pas publier cette clé.

## Supabase

- Organisation : `aymane`.
- Projet : `EMSI Orientation`.
- Référence : `hcduigqjeeqqftbgvhyw`.
- Région : Paris, `eu-west-3`.
- Tarif annoncé à la création : 0 $/mois.
- [Tableau de bord](https://supabase.com/dashboard/project/hcduigqjeeqqftbgvhyw).
- Table `public.conversations` créée par la migration `create_orientation_conversations`.
- RLS activé, quatre politiques limitées au propriétaire et aucun droit de lecture anonyme.
- Test transactionnel : un utilisateur fictif peut écrire et lire sa conversation; un autre ne peut ni la lire, ni la modifier, ni la supprimer, ni insérer au nom du propriétaire. La transaction a été annulée : zéro utilisateur ou conversation de test conservé.
- Audit de sécurité Supabase : aucune alerte au moment du contrôle.
- Auth email activée; aucune vérification par envoi d’email n’a été effectuée.
- Site URL : `https://emsi-orientation.vercel.app` (production déployée).
- Retour autorisé enregistré : `http://localhost:3000/auth/callback`.
- Retour de production autorisé : `https://emsi-orientation.vercel.app/auth/callback`.
- `/api/config` retourne `ai: true` et `auth: true`. L’accès REST anonyme aux conversations est rejeté avec HTTP 401.

## Configuration restante

Google Sign-In est désactivé dans Supabase. Il nécessite un client OAuth Google avec l’URL de retour `https://hcduigqjeeqqftbgvhyw.supabase.co/auth/v1/callback`, puis son Client ID et son secret dans le fournisseur Google de Supabase. Une clé Gemini ne remplace pas ces identifiants OAuth.

Avant une utilisation publique, configurer SMTP, vérifier la connexion par email et la sauvegarde avec de vrais comptes consentants. Sur Vercel, renseigner les variables privées, les deux variables publiques Supabase, l’origine `APP_URL` et Redis, puis autoriser le callback du domaine déployé. Les réglages locaux ne sont pas automatiquement copiés dans Vercel.
