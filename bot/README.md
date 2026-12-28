# Bot Discord — Playlist Promo

Bot Discord en Node.js (`discord.js` v14) connecté au backend Spring Boot (`server/`).

## Commandes disponibles

Le préfixe est configurable via `COMMAND_PREFIX` dans `.env` (par défaut `promo`) :

- `/<prefix>-playlist [semaine]` : affiche la playlist fixée de la semaine (morceaux validés avec `inWeeklyPlaylist = true`).
- `/<prefix>-top [limite] [semaine]` : affiche le classement des morceaux les plus votés (10 par défaut, jusqu'à 25).

## Installation & Lancement

1. Copier `.env.example` en `.env` et renseigner les variables (`DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `API_URL`, `COMMAND_PREFIX`) :
   ```bash
   cp .env.example .env
   ```
2. Installer les dépendances :
   ```bash
   npm install
   ```
3. Enregistrer les commandes slash sur Discord :
   ```bash
   npm run deploy
   ```
4. Démarrer le bot (avec le backend Spring Boot lancé sur `API_URL`) :
   ```bash
   npm start
   ```
   *(ou `npm run dev` pour le rechargement automatique)*

## Tests

```bash
npm test
```
