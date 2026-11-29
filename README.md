# AGRO ERP

Application de gestion pour une entreprise agricole et multidisciplinaire en Algérie :
accompagnement des agriculteurs, projets, commercialisation (intermédiation et revente),
logistique, stock et **trésorerie en partie double** — interface **française (défaut) et arabe (RTL complet)**.

> Démonstration fonctionnelle et connectée à une base de données. Ce n'est pas un prototype
> statique : authentification réelle, permissions appliquées côté serveur, CRUD réel, et une
> comptabilité de caisse/banque dont les soldes sont **dérivés d'écritures équilibrées**.
> Voir `PROJECT_STATUS.md` pour l'état exact (implémenté / simulé / en développement).

## Stack

| Couche | Choix | Pourquoi |
|---|---|---|
| Base de données | **libSQL** (SQLite) — fichier local en dev, **Turso** hébergé en serverless | SQL compatible SQLite, fonctionne sur Vercel via HTTP. Voir `docs/DEPLOYMENT.md`. |
| Serveur | **Express + TypeScript** | API REST, permissions appliquées à chaque route. |
| Client | **React + Vite + TypeScript + Tailwind** | SPA, i18n FR/AR, RTL, thèmes clair/sombre. |
| Monnaie | **Entiers (centimes)** | Arithmétique exacte, aucune dérive flottante. |
| Tests | **Vitest** | Invariants finance + permissions. |

L'écart par rapport au stack Next.js/PostgreSQL suggéré est justifié dans `docs/ARCHITECTURE.md`.

## Démarrage rapide

```bash
npm install                 # dépendances
cp .env.example .env         # configuration locale (valeurs de démo sûres)
npm run db:reset             # crée + remplit la base de démonstration
npm run dev                  # API (http://localhost:4000) + client (http://localhost:5173)
```

Ouvrir **http://localhost:5173**. En mode démo, l'écran de connexion propose des comptes à un clic.

### Production locale

```bash
npm run build                # construit le client (dist/client)
NODE_ENV=production npm start # Express sert l'API + le client sur http://localhost:4000
```

En production, le mode démo est désactivé : pas de cartes de comptes, pas de réinitialisation.

### Déploiement (Vercel + Turso, ou hôte Node)

Voir **`docs/DEPLOYMENT.md`** pour les étapes exactes : créer une base Turso, la
remplir une fois (`DATABASE_URL=… DATABASE_AUTH_TOKEN=… npm run db:seed`), puis
importer le dépôt sur Vercel avec ces variables d'environnement. Un hôte Node
persistant (Render/Railway/Fly) fonctionne aussi avec `npm run build && npm start`.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur + client en développement (rechargement). |
| `npm run build` | Build du client. |
| `npm start` | Serveur de production (sert le client build). |
| `npm run db:migrate` | Applique le schéma. |
| `npm run db:seed` | Remplit la base (si vide). |
| `npm run db:reset` | **Destructif** : recrée et remplit la base de démo (jamais en production). |
| `npm run typecheck` | Vérification TypeScript (serveur + client). |
| `npm test` | Suite Vitest. |

## Comptes de démonstration

| Profil | Email | Mot de passe |
|---|---|---|
| ADMIN | `admin@agro.demo` | `DemoAdmin2026!` |
| WORKER (général) | `worker@agro.demo` | `DemoWorker2026!` |
| WORKER (comptable) | `comptable@agro.demo` | `DemoComptable2026!` |
| WORKER (ingénieur) | `ingenieur@agro.demo` | `DemoIngenieur2026!` |
| WORKER (caissier) | `caissier@agro.demo` | `DemoCaisse2026!` |
| FARMER | `agriculteur@agro.demo` | `DemoAgriculteur2026!` |
| CLIENT | `client@agro.demo` | `DemoClient2026!` |

> **Identifiants de test uniquement.** Désactivés automatiquement en production. Ne jamais
> exposer cette démo sur Internet avec ces mots de passe.

### Essayez ces parcours

- **Admin** → Tableau de bord, puis *Employés → Permissions* : la matrice de permissions granulaire.
- **Ingénieur** → ne voit que ses agriculteurs assignés ; *Finances* renvoie « Accès refusé ».
- **Admin → Finances → Règlements agriculteurs** : le modèle d'agence (commission vs dette).
- **Admin → Rapports** : choisir une période, générer, exporter en CSV.
- **Agriculteur / Client** : portails isolés, filtrés par propriétaire côté serveur.
- Basculez **Français / العربية** (bouton FR/ع) : l'interface bascule en RTL complet.

## Documentation

`docs/ARCHITECTURE.md` · `docs/DATA_MODEL.md` · `docs/PERMISSIONS.md` · `docs/FINANCE_RULES.md`
· `docs/WORKFLOWS.md` · `docs/DESIGN_SYSTEM.md` · `docs/TESTING.md` · `docs/RESEARCH.md` · `docs/SKILLS.md`

## Avertissements (démo ≠ production)

Cette démonstration **n'est pas** prête pour la production sans vérification séparée : clauses
contractuelles légales, taux de TVA, paie, traitement bancaire réel, protection des données,
déploiement et durcissement sécurité. Les règles métier (commissions, modèles de contrat) doivent
être confirmées par la direction de l'entreprise. Aucune transaction financière réelle, signature
légalement certifiée ou notification externe n'est effectuée.
