# FLAIR · IGN

[English](https://ignf.github.io/FLAIR/) · [Français](https://ignf.github.io/FLAIR/index_fr.html)

FLAIR rassemble les jeux de données, modèles, codes et publications de l’IGN pour la cartographie de l’occupation du sol. Le site présente FLAIR-HUB et ses extensions, ainsi que les défis FLAIR #1 et FLAIR #2.

## Consulter le site

Ouvrir `index.html` en anglais ou `index_fr.html` en français. Les visualisations fonctionnent hors ligne. Les liens externes nécessitent une connexion.

Le site est statique. GitHub Pages peut servir la racine de la branche `main` avec `.nojekyll`. Les chemins sont relatifs pour fonctionner sous `/FLAIR/`. La redirection `flairhub.html` préserve les anciens liens.

## Modifier le site

Les pages HTML sont déjà générées. Modifier les sources de `_src/` puis lancer les commandes suivantes à la racine pour mettre à jour les douze pages en français et en anglais.

```sh
python -m pip install "Jinja2>=3.1,<4"
python _src/build.py
```

- `base.html` contient la navigation, le pied de page et les éléments communs.
- `home.html`, `explore.html` et `models.html` composent l’accueil.
- `dataset.html` et `extensions.html` définissent les fiches et les extensions.
- `build.py` contient les chiffres clés et les publications. `references.json` contient les citations BibTeX, les liens de téléchargement et les fréquences par classe.
- Les styles et scripts de `assets/` sont directement utilisables. Le comparateur lit les images individuelles et les petites couches regroupées dans `assets/tiles/layers.js`.

## Sources et traitements

Les vues interactives de l’en-tête proviennent des archives d’entraînement [FLAIR #1](https://github.com/IGNF/FLAIR-1), © IGN, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf). Référence de la donnée [Garioud et al., 2022](https://arxiv.org/abs/2211.12979). Consultation le 18 décembre 2026.

| Secteur | Domaine et zone |
| --- | --- |
| Annecy | D074_2020 / Z3_UN |
| Finistère | D029_2021 / Z18_AU |
| Ariège | D009_2019 / Z14_UF |
| Haute-Savoie | D074_2020 / Z8_UF |

Les dalles ont été assemblées selon leurs coordonnées puis rendues en WebP avec une résolution réduite et un contraste renforcé. Le comparateur et sa légende suivent la [palette CoSIA de FLAIR-HUB](https://github.com/IGNF/FLAIR-HUB/blob/main/color-styles/flair-hub-qgis-style-cosia-num.qml), dans l’ordre des identifiants FLAIR #1. Le style QGIS CoSIA attribue le même gris foncé aux classes mixte, ligneux et indéterminé. Les masques sont rééchantillonnés au plus proche voisin puis encodés en WebP sans perte. Les couleurs originales sont conservées dans les planches scientifiques. La mention 20 cm renvoie à la résolution de la donnée source. Les aperçus ne conviennent pas à une exploitation scientifique.

Les couvertures des trois jeux illustrent le projet avec des données FLAIR #1. La couverture de FLAIR-HUB juxtapose le visible, le proche infrarouge en fausses couleurs, le relief et les annotations. Les exemples du sélecteur de modalités proviennent des GeoTIFF de l’échantillon FLAIR-HUB. Les illustrations détaillées restent accessibles en pleine résolution en cliquant dessus.

Les ressources ajoutées incluent les [collections de modèles de l’IGN](https://huggingface.co/collections/IGNF/flair-models) et le [navigateur de données](https://huggingface.co/datasets/IGNF/FLAIR-HUB/blob/main/flair-hub-HF-dl.py). Les volumes de téléchargement indiqués sont arrondis en unités décimales d’après la taille des archives.

Le [logo IGN](https://www.ign.fr/files/default/2020-06/logoIGN_300x200.png) est celui de l’institut. La typographie DM Sans est hébergée localement avec sa licence OFL dans `assets/fonts/`.

Les illustrations des modèles proviennent des publications [FLAIR-HUB](https://arxiv.org/abs/2506.07080), [FLAIR #2](https://arxiv.org/abs/2310.13336) et [FLAIR #1](https://arxiv.org/abs/2211.12979). Le pictogramme [Hugging Face](https://huggingface.co/front/assets/huggingface_logo-noborder.svg) est hébergé localement.

## Model Explorer

Les pages [française](FLAIR-HUB/models_fr.html) et [anglaise](FLAIR-HUB/models.html) présentent les poids FLAIR-HUB publiés par l’IGN. Le catalogue est statique. Le filtre fonctionne sans requête réseau. Les fiches Hugging Face s’ouvrent dans un autre onglet.

Le gabarit `_src/model_explorer.html` lit la liste `FLAIR-HUB.catalog` de `_src/references.json`. Chaque entrée contient le suffixe du dépôt après `IGNF/FLAIR-HUB_` (`key`), les entrées requises (`inputs`), l’architecture (`arch`), la mIoU en pourcentage (`miou`) et le nombre de paramètres en millions (`params`). Pour ajouter des poids, vérifier la fiche et les entrées du modèle, compléter la liste et relancer le générateur.

Les variantes aériennes RVB et IR représentent deux combinaisons de bandes de la même source. Sélectionner les deux autorise les deux variantes. Le mode exact exige toutes les sources cochées. Sans filtre, tous les modèles de la tâche sont affichés. Les scores proviennent des fiches de chaque modèle. La mIoU porte sur les 50 700 dalles de test de la partition officielle `split_1`, également appelée `split_flairhub` dans [l’article FLAIR-HUB, section IV-B](https://arxiv.org/html/2506.07080v1#S4.SS2). Le benchmark cultures publié sur la [fiche du jeu](https://huggingface.co/datasets/IGNF/FLAIR-HUB) exclut deux classes et présente des valeurs différentes. Les entrées d’élévation de LC-B et LC-L ont été vérifiées dans les en-têtes des poids.

## Visualisations

- L’accueil rassemble la carte et le comparateur dans `#coverage`. Il présente un échantillon de sept dalles, dont les centres sont en Lambert-93. Les dix couches restent disponibles sans requête vers un serveur externe.
- Les modèles sont classés par jeu. FLAIR-HUB est maintenu. Les ressources des deux défis restent disponibles à des fins de reproduction.
- La fiche FLAIR-HUB renvoie vers `FLAIR-HUB/extensions_fr.html` ou `FLAIR-HUB/extensions.html`. Chaque extension dispose d’une présentation horizontale et d’un sélecteur indépendant. Les exemples couvrent trois zones complètes de 512 m de côté en Gironde, domaine D033-2018. La vue urbaine est UU-S2-U2, la vue périurbaine UF-S2-U6 et la vue agricole AF-S2-N9. La sélection est indépendante de l’échantillon de l’accueil.
- Les données Sentinel-2 L3A proviennent des [archives FLAIR-HUB de l’IGN](https://huggingface.co/datasets/IGNF/FLAIR-HUB/tree/main/data). Les douze synthèses RVB sont numérotées dans l’ordre du fichier, sans hypothèse sur le mois de départ. Le contraste est commun aux trois zones.
- Les nuages de points proviennent de [MALiBU3D](https://huggingface.co/datasets/LouisGeist/MALiBU3D), Louis Geist et coll., d’après le programme LiDAR HD. Le pied du visualiseur indique l’effectif des 25 dalles originales et la date d’acquisition LiDAR. Les dates d’acquisition des modalités peuvent différer.
- Le nuage charge 6 000 points par dalle, soit 150 000 points par zone. À partir de ×1,6, le fichier complémentaire ajoute 225 000 points distincts. Le zoom atteint ×6. Le glisser déplace la vue agrandie. Le curseur règle la rotation. Au clavier, utiliser + et −, les flèches et 0 pour réinitialiser.
- Les coordonnées sont quantifiées sur 16 bits en XY et 8 bits en altitude. La hauteur au-dessus du sol est bornée entre 0 et 25,4 m et les valeurs manquantes apparaissent en gris. La palette d’intensité accentue les faibles retours. Le masque forestier est échantillonné aux coordonnées des points. Les habitats montrent les étiquettes par point selon quatre axes écologiques. Les classes et les couleurs proviennent des fichiers MALiBU3D. Seules les classes présentes dans l’échantillon sont légendées. Le graphe routier 2D est projeté sur le relief estimé à partir des cinq points voisins. Ces rendus sont réservés à la visualisation.

### Régénération facultative des ressources

Les ressources prêtes à servir figurent déjà dans `assets`. Les scripts suivants prennent en argument un dossier de données brutes indépendant du site. Ils sont uniquement nécessaires pour recréer les visuels.

- `python _src/coverage.py DOSSIER` utilise Shapely et PyProj pour convertir les [limites simplifiées](https://github.com/gregoiredavid/france-geojson/blob/master/departements-version-simplifiee.geojson) placées dans dep.json.
- `python _src/rasters.py DOSSIER` utilise Rasterio et NumPy. Placer à plat les fichiers .tif des sept identifiants précisés dans le script, extraits de [l’échantillon](https://storage.gra.cloud.ovh.net/v1/AUTH_366279ce616242ebb14161b7991a8461/defi-ia/flair_hub/FLAIR-HUB_TOY_DATASET.zip), et les [styles QGIS de l’IGN](https://github.com/IGNF/FLAIR-HUB/tree/main/color-styles) renommés cosia.qml et lpis.qml. Les masques PNG indexent les valeurs numériques de FLAIR-HUB dans ces palettes. Les images Sentinel du comparateur affichent une médiane annuelle par bande. Les hauteurs représentent la différence surface moins terrain, bornée entre 0 et 20 mètres.
- `python _src/regions.py DOSSIER` utilise Rasterio, NumPy, SciPy et Shapely. Placer dans ce dossier la série D033-2018_SENTINEL2-3A_TS.zip renommée s2.zip, les fichiers MALiBU3D `tiles.csv`, `labels.json` et `palettes.json` et les trois archives désignées par `_src/regions.json`, avec leurs noms d’origine. Le script contrôle la grille 5 × 5 côté Sentinel-2 et LiDAR, rétablit les coordonnées absolues des points avec coord_translation, puis génère les mosaïques, les deux niveaux de détail des nuages et les palettes. Relancer ensuite le générateur HTML.

Crédits des données · IGN, FLAIR-HUB, Sentinel-2 et Louis Geist et coll. pour MALiBU3D. Licence Ouverte 2.0.
