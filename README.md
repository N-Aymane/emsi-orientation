# EMSI Orientation

Application Next.js bilingue pour découvrir six filières à travers des missions interactives, un bilan d’intérêts et un chatbot documentaire. Projet indépendant, sans affiliation officielle revendiquée.

Production : [emsi-orientation.vercel.app](https://emsi-orientation.vercel.app). Code : dépôt GitHub privé `N-Aymane/emsi-orientation`.

Les six missions proposent désormais les blocs [LogicFlow](docs/LOGICFLOW.md), un [treillis](docs/TRUSS.md), une [ligne de production](docs/FACTORY.md), un [circuit RC](docs/CIRCUIT.md), une [cellule de tri automatisée](docs/AUTOMATION.md) et un [portefeuille financier fictif](docs/FINANCE.md). La finance permet de comparer allocations, protection par option, frais et liquidité sur quatre scénarios de 128 trajectoires. Les performances techniques restent indépendantes du bilan d’intérêts.

## Démarrage

Node.js 24 et npm. Depuis ce dossier :

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev -- --webpack
```

Ouvrir http://localhost:3000. Les missions, retours et bilans fonctionnent sans clé. Le chatbot ne simule aucune réponse lorsqu’aucun service IA n’est configuré.

Les dépendances sont verrouillées. Next.js installé : 16.4.6. Si Turbopack ne peut pas créer ses processus sur Windows, utiliser `--webpack` pour le développement et la compilation.

## Configurer le modèle

Dans `.env.local`, renseigner `AI_PROVIDER=google`, `AI_MODEL=gemini-4-hydrogen` et `AI_API_KEY` avec une clé ayant accès à Gemini 4 Hydrogen sur votre compte Google AI Studio. Consulter le [catalogue officiel](https://ai.google.dev/gemini-api/docs/models). Le modèle reste configurable et aucune clé ne doit commencer par `NEXT_PUBLIC_`.

Pour un modèle fine-tuné :

```dotenv
AI_PROVIDER=compatible
AI_MODEL=your-served-model-name
AI_API_KEY=your-private-endpoint-key
AI_BASE_URL=https://your-inference-server.example/v1
```

L’endpoint doit supporter Chat Completions et le streaming SSE. En développement, une URL HTTP locale est acceptée. Depuis Vercel, utiliser un endpoint HTTPS accessible et authentifié; l’adresse `localhost` désigne le serveur Vercel, pas votre PC. Le PC doit rester allumé si le modèle y est servi. Le RAG et les missions restent inchangés.

## Orchestration LangGraph

`lib/guidance-graph.ts` orchestre le chatbot et le bilan avec LangGraph.js dans les fonctions Node.js de Next.js sur Vercel. Le graphe calcule les intérêts côté serveur, puis sélectionne le parcours adapté : question documentaire, débriefing d'une mission ou bilan expliqué. La recherche privilégie la question actuelle et complète, si nécessaire, les passages avec les questions précédentes et le profil. La génération utilise toujours le fournisseur configuré via l'AI SDK et le flux NDJSON existant. Le bilan déterministe reste disponible sans modèle ou après une panne du fournisseur.

Le graphe est borné à 12 étapes par appel, avec les délais existants de 45 secondes pour le chat et 20 secondes pour la narration. Chaque requête reconstruit l'état à partir de la conversation validée. Le brouillon navigateur et la sauvegarde Supabase consentie assurent la continuité entre les appels. Aucun serveur LangGraph séparé, nouvelle variable d'environnement ou stockage de checkpoints supplémentaire n'est requis pour cette version.

## Sauvegarde et connexion

1. Créer un projet Supabase et exécuter `supabase/schema.sql` dans un projet neuf. Ce script est un bootstrap à exécuter une seule fois; pour un projet existant, créer et revoir une migration avant application.
2. Renseigner `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Ne jamais utiliser une clé `service_role` dans le client.
3. Activer Google dans Auth > Providers et configurer son client OAuth. Ajouter le callback Supabase indiqué dans la console au client Google.
4. Dans Supabase Auth URL Configuration, définir Site URL et autoriser `http://localhost:3000/auth/callback` et `https://votre-domaine/auth/callback`. Même domaine et même navigateur pour un lien email PKCE.
5. Pour permettre une confirmation email par token hash, utiliser un lien de modèle email de la forme `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. Configurer un fournisseur SMTP pour les vrais utilisateurs et tester la délivrabilité.
6. `APP_URL` doit correspondre exactement à l’origine, sans slash final. Les previews nécessitent leur propre configuration d’origine et de redirection.

L’invité garde un brouillon local. Après connexion, « Sauvegarder » importe ce brouillon par son UUID, puis active la sauvegarde automatique. Les répétitions sont des upserts, pas de nouvelles conversations. Les sauvegardes sont privées via Auth et RLS. La déconnexion retire la copie locale. Une panne de sauvegarde garde le brouillon et affiche un bouton de nouvelle tentative. Aucune conversation n’est collectée automatiquement pour le fine-tuning.

## Déploiement Vercel

Importer ce dépôt comme projet Next.js, répertoire racine actuel, Node 24. Configurer les variables de `.env.example`, dont les secrets IA, Supabase et `APP_URL`. Exécuter `supabase/rate-limit.sql` pour la limitation partagée des requêtes dans le projet Supabase existant. Si `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` sont renseignés, Redis devient prioritaire. En production, une panne du limiteur refuse la requête; la mémoire locale n’est utilisée qu’en développement.

Pour une nouvelle installation, générer un secret aléatoire `RATE_LIMIT_SECRET`, l’enregistrer dans `.env.local` et dans les variables Vercel, puis exécuter `node scripts/rate-limit-config.mjs`. Appliquer le SQL produit dans le projet Supabase après la migration. Il contient uniquement l’empreinte du secret. La RPC de budget exige ce secret applicatif et ne permet pas de lire les compteurs ou les conversations.

Build : `npm run build -- --webpack`. Les fonctions utilisent Node.js et le chatbot autorise au maximum 60 secondes d’exécution, avec une interruption du fournisseur à 45 secondes. Le modèle n’est pas chargé dans une fonction Vercel. Ne pas déployer les données d’essai ni des secrets.

## Corpus et conseil

`emsi_orientation/` conserve les données sourcées au 16 novembre 2026. `lib/glossary.ts` ajoute des explications pédagogiques générales FR/EN; elles ne constituent pas une maquette officielle EMSI. La recherche lexicale bilingue envoie jusqu’à cinq passages. Les liens affichés viennent exclusivement du registre local, jamais d’une URL inventée par le modèle. Ils sont étiquetés « sources consultées » et ne prouvent pas à eux seuls que chaque affirmation générée est exacte.

Les intérêts correspondent à la moyenne des réponses présentes à trois questions de réflexion, sur cinq niveaux. Les missions passées et les réponses absentes sont exclues; le score technique ne sert pas au classement. Les égalités à la troisième place sont toutes conservées, ce qui peut produire plus de trois pistes. Les données, admissions et campus inconnus restent inconnus.

## Vérification

```powershell
npm run typecheck
npm test
npm run test:e2e
npm run build -- --webpack
```

Pour Playwright, installer Chromium (`npx playwright install chromium`) ou définir `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` vers un navigateur compatible déjà installé. Les tests E2E sans secrets vérifient le parcours invité et les états de configuration manquante. Les tests du protocole IA utilisent un fournisseur local simulé, clairement limité aux tests. La validation réelle Google, email, OAuth et RLS exige un projet et des clés configurés; voir `docs/VERIFICATION.md`.

## Évolution

Mettre à jour le corpus avec validation humaine des tarifs, admissions et accréditations. Constituer un jeu indépendant de dialogues revus avant de fine-tuner. Évaluer les citations, l’abstention, le français et l’anglais sur le même corpus avant de changer le modèle.

Direction d’interface inspirée des skills Taste et Unslop. Unslop a été créé par Damir Sokolovsky (@heydamir), sous licence CC BY 4.0. Les illustrations de missions sont les véritables simulations interactives de l’application, pas des captures factices.
