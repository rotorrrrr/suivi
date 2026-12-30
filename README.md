# Suivi physique

Appli web pour iPhone : https://rotorrrrr.github.io/suivi/

- `index.html`, `app.js` : la page, les calculs. `depot.js` : le stockage (téléphone d'abord, puis Firebase). `sw.js` : l'ouverture sans réseau.
- `config.js` : les deux valeurs du projet Firebase, publiques par nature.
- `firestore.rules` : à publier dans Firebase, Firestore, Règles. C'est ce qui rend les données privées.
- Après chaque modification : `node version.cjs`.

Ne jamais mettre de données personnelles ici : le dépôt est public.
