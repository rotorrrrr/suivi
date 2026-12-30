# Suivi physique

Appli web pour iPhone : https://rotorrrrr.github.io/suivi/

- `index.html`, `app.js` : la page, les calculs. `depot.js` : le stockage (téléphone d'abord, puis GitHub). `sw.js` : l'ouverture sans réseau.
- `config.js` : le dépôt privé qui reçoit les données. On y accède avec une clé GitHub limitée à ce dépôt (Contents : Read and write), collée une fois dans l'appli.
- Après chaque modification : `node version.cjs`.

Ne jamais mettre de données personnelles ici : le dépôt est public.
