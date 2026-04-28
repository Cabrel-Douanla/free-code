# Brief — Intégration LLM embarqué offline dans Void Editor

## Contexte

Tu travailles sur un fork de Void Editor (fork de VS Code / Code-OSS, MIT).
Void est déjà un éditeur IA : les conventions, l'architecture des providers,
le chat panel, l'inline completion et les interfaces LLM sont déjà en place.

Ton unique mission : **intégrer un LLM open source léger qui tourne localement,
sans connexion internet, en remplacement ou en complément des providers cloud existants.**

---

## Modèles cibles

| Rôle | Modèle | Format |
|---|---|---|
| Défaut embarqué | Qwen2.5-Coder-1.5B-Instruct | GGUF Q4_K_M |
| Option Pro | Qwen2.5-Coder-7B-Instruct | GGUF Q4_K_M |
| Runtime d'inférence | llama.cpp via `node-llama-cpp` | — |

Les deux modèles sont sous licence Apache 2.0, usage commercial libre.
Le fichier GGUF sera stocké dans le dossier `models/` du projet en dev,
et dans `app.getPath('userData')/models/` en production.

---

## Ce qu'il faut faire

### 1. Ajouter le provider local
Créer un nouveau provider LLM "Local (Offline)" dans le système de providers
existant de Void, en suivant exactement les mêmes conventions que les providers
cloud déjà présents (OpenAI, Anthropic, etc.).

Ce provider doit :
- Charger le modèle GGUF via `node-llama-cpp` au démarrage (ou à la demande)
- Exposer le streaming de tokens dans le même format que les autres providers
- Apparaître dans la liste de sélection de modèles de l'UI existante

### 2. Sélection et téléchargement du modèle
Dans les settings existants de Void, ajouter une section "Modèle local" permettant :
- De choisir entre les modèles disponibles (0.5B / 1.5B / 7B)
- De voir le statut (modèle chargé / non chargé / en cours de chargement)
- De déclencher le téléchargement du GGUF depuis Hugging Face si absent

### 3. Indicateur d'état
Afficher dans la statusbar ou le chat panel si l'inférence est locale ou cloud,
et l'état de chargement du modèle (chargement en cours, prêt, erreur).

---

## Ce qu'il ne faut PAS toucher

- L'architecture du chat panel
- Le système d'inline completion
- Les providers cloud existants
- Les conventions de code et de fichiers du projet

---

## Contraintes

- Le modèle tourne dans le main process, pas dans le renderer
- Zéro dépendance réseau pendant l'inférence
- Si le modèle n'est pas chargé, fallback gracieux vers les providers cloud existants
- Respecter les conventions TypeScript et d'architecture déjà en place dans Void
