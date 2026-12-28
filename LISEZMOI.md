# Noé Mémorable, le site et /admin

## Avant de remplacer le site actuel

Si l'ancien back-office contient déjà des numéros, exporte-les d'abord. Ce nouveau site démarre avec une liste vide.

## Mettre en ligne

Il faut un hébergeur qui fait tourner Node 18 ou plus récent.

1. Envoie tout ce dossier sur l'hébergeur (sans `node_modules`).
2. Dans ses réglages, ajoute ces variables d'environnement :
   - `ADMIN_PASSWORD` : ton mot de passe, 12 caractères au moins. Sans lui, /admin reste fermé.
   - `DATA_DIR` : un dossier **permanent** de l'hébergeur (souvent appelé « volume » ou « disque persistant »). `data/` par défaut.
   - `PORT` (3000 par défaut) et `TRUST_PROXY` (`true` ou le nombre de proxies, 1 par défaut) si besoin.

   Ce sont les mêmes noms que sur l'ancien site : rien à changer si l'hébergeur était déjà réglé.
3. Commande d'installation : `npm install`. Commande de démarrage : `npm start`. (`npm run build` est accepté mais ne fait rien : il n'y a rien à construire.)
4. Le domaine doit être en https.

Le dossier permanent est indispensable. Certains hébergeurs effacent leurs fichiers à chaque mise à jour : sans lui, les numéros et les photos seraient perdus.

## Essayer sur ton ordinateur

Copie `.env.example`, renomme la copie `.env`, écris ton mot de passe dedans, puis :

    npm install
    npm start

Le site s'ouvre sur http://localhost:3000 et l'admin sur http://localhost:3000/admin

## Où sont les choses

- `server.js` : le serveur (`server/index.js` ne fait que le lancer, pour garder l'ancien chemin de démarrage)
- `pages/site.html` : le site. Les réseaux sociaux se changent en haut de ce fichier
- `pages/admin.html` et `pages/admin.js` : l'admin
- `public/fichiers` : polices et bulles
- dossier de données (`DATA_DIR`) : `numeros.json`, `contenu.json`, `secret.json` et `photos/`. C'est lui qu'il faut sauvegarder. Ne le mets jamais dans un dépôt public

## À savoir

- L'admin récolte les numéros mais n'envoie pas de SMS. La liste se télécharge en CSV, au format international qu'acceptent les services d'envoi.
- Chaque numéro est gardé avec la date et la phrase que la personne a acceptée. Si quelqu'un veut sortir de la liste, supprime son numéro dans l'admin et chez le service d'envoi.
- Changer le mot de passe déconnecte tous les appareils.
- Le fichier Condor fourni est une version d'essai. Il faut la licence web avant la mise en ligne.
