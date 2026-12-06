# Maquette v3 : le parcours au défilement

- **Date** : 20 octobre 2026
- **Auteur** : Grégoire Tinnes, avec Claude
- **Statut** : spec validée par Grégoire ; maquette terminée et validée le 23 octobre 2026
- **Fin du parcours** : le bureau de la section Contact a sa propre spec (`2026-10-21-maquette-v3-bureau.md`).
- **Maquette** : canevas Claude Design « Maquette portfolio v3 » ([lien privé](https://claude.ai/artifact/Qm7HYAAf7d991WuXECGZue))
- **Lien avec la spec principale** (`2026-10-14-portfolio-design.md`) : la charte « Musée de nuit » reste valable (typographie, couleurs, mouvement « Poétique », lumière selon l'heure, animations réduites automatiques). La v3 remplace la mise en page de l'accueil : les cartes flottantes à plat et le contact sur photo. La spec principale a été mise à jour avec la v3 le 23 octobre 2026 (sections 4, 5.4, 5.5, 7.4 et 11).

## 1. Intention

Un seul travelling arrière. On part de la planète du Petit Prince ; en faisant défiler, la caméra recule, les projets passent un par un et font leur mise au point, puis on se retrouve dans le vide, où apparaît le contact.

Ce même recul finit dans un bureau : la caméra repasse par la fenêtre et s'arrête dans les yeux de la personne assise, face à la fenêtre et à son écran. Le site devient un seul plan, de la planète rêvée jusqu'au rêveur qui la regarde. Cette fin est décrite dans la spec du bureau.

## 2. Décisions

| #   | Sujet                    | Choix                                                                                                                      |
| --- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Mouvement de caméra      | un seul travelling arrière                                                                                                 |
| 2   | Présentation d'un projet | mise au point automatique (profondeur de champ), cartel affiché tant que la carte est nette                                |
| 3   | Rythme                   | d'ancre en ancre (l'ouverture, chaque projet, le contact), sur ordinateur comme sur mobile                                 |
| 4   | Texte de l'ouverture     | reste net au premier plan, puis s'efface avant le premier projet                                                           |
| 5   | Disposition              | alternance gauche/droite irrégulière, centre libre                                                                         |
| 6   | Fin                      | le contact dans le vide, sans photo                                                                                        |
| 7   | Ouvrir un projet         | plongée dans la carte ; au retour, on retrouve le parcours au même endroit                                                 |
| 8   | Mobile                   | le même parcours, adapté ; version allégée automatique si le téléphone peine                                               |
| 9   | Repère                   | aucun : le compteur de distance a été retiré (22 octobre 2026)                                                             |
| 10  | Maquette                 | un nouveau canevas Claude Design                                                                                           |
| 11  | Technique de la maquette | prototype interactif en 3D CSS, complété par un storyboard                                                                 |
| 12  | Projet suivant           | directement l'étude suivante, par un glissement latéral (2 novembre 2026, spec principale 5.4)                             |
| 13  | Indice de clic           | sur ordinateur, un curseur « Voir le projet » en verre dépoli ; sur mobile, une flèche d'ouverture dans le coin de l'image |
| 14  | Appel de l'ouverture     | un seul, en bas au centre : « Voir les projets » (22 octobre 2026)                                                         |
| 15  | Liens de l'en-tête       | un fondu au noir, rapide, quel que soit le lien (22 octobre 2026)                                                          |
| 16  | Projets                  | sur un anneau autour de la planète, un projet en avant, flèches et glissement de côté (4 novembre 2026, section 5.1)       |

## 3. Le canevas v3

Un canevas « Maquette portfolio v3 », séparé de celui de la v2, avec ces plans de travail :

1. **Parcours, ordinateur** (1440 × 900) : on fait défiler à l'intérieur du plan de travail pour faire reculer la caméra. Réglages : « ancre » (pour se placer sur l'une d'elles) et « heure » (Heure du visiteur, Aube, Crépuscule).
2. **Parcours, mobile** (390 × 844) : le même parcours, adapté. Mêmes réglages.
3. **Storyboard** : huit moments clés côte à côte, lisibles sur téléphone : l'ouverture ; le début du recul ; le premier projet net ; l'entre-deux ; un projet au milieu ; le dernier projet ; le contact dans le vide ; la plongée dans une carte. Il n'est plus mis à jour depuis l'arrivée du bureau (le contact y reste dans le vide) : il n'est pas nécessaire à l'intégration.
4. **Étude de cas** : la page de la v2, en arrivée de la plongée, avec la carte cliquée comme média d'ouverture.
5. **Titre animé** : le composant de la v2.
6. **Charte** : celle de la v2.

Les réglages ne s'affichent que dans l'éditeur, sur ordinateur. Sur téléphone, on fait défiler le parcours mobile, et le storyboard montre les moments clés d'un coup d'œil.

La scène (étoiles, planète, cartes, cartels, textes) est un seul composant, utilisé par les deux parcours et par les huit images du storyboard, chacun à sa position. Comme un composant importé ne peut pas porter de styles partagés, ses animations (flottement, scintillement, dérive de la caméra) sont calculées en JavaScript à partir du temps et de la progression, et ses styles sont tous en ligne.

## 4. La scène et la caméra

- **Espace** : perspective CSS. La planète est l'objet le plus lointain et sert de point de fuite. Les projets sont posés le long du trajet, entre la planète et la position finale de la caméra. Trois couches d'étoiles (environ 60, 40 et 20) remplissent le volume à des profondeurs croissantes.
- **Recul** : la caméra ne fait que reculer. La planète, posée à gauche sur l'ouverture (600 px) avec son décor d'étoiles et de planètes lumineuses, glisse vers le centre en s'éloignant, jusqu'à n'être plus qu'une petite lumière floue. Les étoiles proches défilent plus vite que les lointaines.
- **Petits mondes** : vingt et un sur ordinateur, seize sur mobile, de la même famille que le décor de la planète : disques lumineux, planètes à anneau (vu de biais, ou par la tranche comme un trait), une planète et sa lune, petites étoiles à cinq branches, tous blancs. Posés entre les projets, en haut et en bas de l'image ou sur le côté libre, à l'écart des cartes et des cartels, ils arrivent de derrière, passent et s'éloignent vers la planète avec les étoiles. Discrets : opacité de 0,5 à 0,75, flous hors du plan net comme les cartes, ils flottent de quelques pixels. Ajoutés le 22 octobre 2026 pour l'immersion ; cinq de plus (trois sur mobile) entourent le premier projet, qui paraissait vide.
- **Les astéroïdes du livre** : essayés le 22 octobre 2026 (six des petits mondes devenus les astéroïdes 325 à 330, avec leurs habitants), puis écartés par Grégoire le 23 octobre ; les petits mondes restent tels quels.
- **Le vent sur la planète** : l'écharpe du Petit Prince flotte doucement, une vague qui court du cou jusqu'au bout du ruban (une boucle de 6 s, en 96 images rendues par le prototype `docs/prototypes/petit-prince`, `npm run vent`) ; la rose se balance au même souffle, en continu et sans à-coup (de −1,2° à 2,4°, un aller-retour de 6 s, accéléré et ralenti en douceur ; amplitude augmentée de moitié le 23 octobre 2026 pour qu'il se voie un peu plus) ; toutes les 7 à 14 s, un coup de vent presse les deux ensemble (1,6 fois plus vite pendant 2,2 s). Avec « Réduire les animations », et dans le storyboard, la planète reste le rendu fixe.
- **Vie d'une carte** : elle arrive par-dessus l'épaule, tout près et floue, en fondu ; elle devient nette quand elle occupe environ un tiers de la largeur de l'écran (de 30 à 38 % selon la carte) ; puis elle repart vers la planète en rapetissant, en se floutant et en s'estompant.
- **Ancres** : le défilement s'arrête toujours sur une ancre : l'ouverture, l'anneau des projets (section 5), puis le contact. La vue suit le geste (molette, pavé tactile, doigt) d'autant qu'il défile, jusqu'à l'ancre voisine au plus, puis un aimant la mène à une ancre quand le geste s'arrête (choix de Grégoire, 11 novembre 2026) : à l'ancre suivante au-delà de 22 % du chemin, après un geste rapide du doigt (plus de 0,3 px/ms) ou un cran de molette de souris, sinon retour à l'ancre de départ ; on ne reste jamais entre deux. Chaque passage demande environ un écran de molette ou de pavé tactile ; au doigt, environ 0,6 écran de doigt. L'aimant agit 90 ms après le dernier mouvement de la molette, ou au lâcher du doigt, et glisse un peu plus vite que le rythme normal (réglage « ferme », choisi par Grégoire le 11 novembre 2026 parmi trois). L'arrivée au bureau suit aussi le défilement (une seconde au plus vite), et l'aimant la joue à son rythme de 3,5 s. Le clavier et les clics vont toujours d'une ancre à l'autre d'un coup. `?scroll=1` (doux : 35 %, 240 ms), `?scroll=2` (moyen : 30 %, 160 ms) et `?scroll=0` (l'ancien geste tout ou rien : un geste, une ancre) servent à comparer. Au doigt, le geste est « piloté » (choix de Grégoire du 13 novembre 2026, après un léger flottement sur téléphone, surtout de l'anneau au contact) : c'est le parcours qui déplace la page sous le doigt, comme la molette, environ 0,6 écran de doigt par passage, sans défilement du navigateur (ni barre d'adresse qui se replie, ni « tirer pour actualiser ») ; la vue colle au défilement, sous le doigt et pendant la glissade de l'aimant, qui repart à la vitesse du doigt et, de l'anneau au contact, avance d'un pas régulier sur l'horloge de l'arrivée. `?doigt=1` (serré : la même vue collée, la page défilée par le navigateur) et `?doigt=0` (l'ancien geste, la vue lissée derrière le défilement) servent à comparer. Jusqu'au 4 novembre 2026, chacun des projets avait son ancre, sur un tronçon où la caméra suivait `f(s) = s + k · sin(2πs) / 2π` (`k = 0,75`) ; l'anneau les a remplacées.
- **De l'ouverture à l'anneau** : un seul glissement de 1,15 s (`easeInOutSine`, une durée proche de l'ancien passage au premier projet), sans à-coup : la caméra recule d'un mouvement régulier, la planète rapetisse et glisse au centre en restant nette, et l'anneau, déjà autour d'elle, se resserre jusqu'à sa taille. Le texte de l'ouverture s'efface dans le premier tiers du mouvement, avant que les cartes n'apparaissent.
- **Longueur** : trois écrans trois quarts de défilement : l'ouverture et le recul jusqu'à l'anneau (un écran et demi environ), puis la fin.
- **Compteur** : retiré le 22 octobre 2026, à la demande de Grégoire ; la distance depuis l'astéroïde B 612 n'est plus affichée.
- **Touches « poétiques »** : la caméra dérive très légèrement (quelques pixels, une fraction de degré, sur une dizaine de secondes) ; sur ordinateur, elle s'incline de 1 à 2° vers la souris, ce qui remplace la parallaxe de la v2. La planète garde la lumière selon l'heure.

## 5. Les projets

### 5.1 L'anneau autour de la planète (4 novembre 2026)

Choisi par Grégoire le 4 novembre 2026 (proposition 1, cartel collé à la carte, parmi cinq), sur ordinateur puis aussi sur mobile, où il remplace le parcours de projet en projet. Il remplace les sections 5.2 et 8 pour les projets.

- **Une seule halte** : tous les projets tiennent sur une seule ancre. Les cartes (sept depuis le 31 octobre 2026) sont posées sur un anneau elliptique, incliné, autour de la planète du Petit Prince, au centre de l'écran ; un projet est en avant, net et éclairé (le premier de la liste par défaut), les autres tournent derrière, plus petits, flous et estompés. La planète passe devant le fond de l'anneau.
- **Éléments stellaires** : de la poussière d'étoiles (900 grains) et quelques corps (disques lumineux, planètes à anneau, une lune ; les petites étoiles à cinq branches sont retirées le 4 novembre 2026, à la demande de Grégoire) gravitent sur l'anneau, dessinés dans un canvas 2D derrière les cartes ; ils suivent l'anneau avec un léger retard, plus souple. La moitié lointaine de l'anneau passe sous la planète : seuls la planète et ses personnages la cachent, pas l'espace transparent autour (4 novembre 2026, à la demande de Grégoire). Le trait de l'anneau et 60 % des grains prennent la couleur de l'accent à leur place sur l'anneau, du vert au bleu ciel (spec principale, section 6.3, 9 novembre 2026).
- **Tourner l'anneau** : les flèches en bas au centre (précédent, suivant), avec entre elles un compteur discret « 01 / 07 » (le projet en avant) ; depuis le 30 novembre 2026 (choix de Grégoire parmi dix propositions, la 4 avec le mouvement de la 1), les flèches sont des boutons ronds en verre dépoli, comme le disque « Voir le projet », qui prennent une lueur turquoise au survol, et le compteur est dans une pastille de verre ; quand l'anneau tourne, le chiffre roule dans le sens du mouvement (l'ancien sort par le haut ou le bas pendant que le nouveau entre) et la flèche pressée part dans son sens puis revient de l'autre côté, sans ces deux mouvements si le visiteur réduit les animations ; ←/→ au clavier ; la molette ou le pavé tactile de côté ; un clic sur une carte de derrière l'amène en avant (sans l'ouvrir) ; le focus clavier sur une carte aussi. L'anneau tourne sur un ressort amorti (ω = 5,2), sans rebond : départ souple, arrivée qui se pose, environ une seconde. L'anneau boucle : après le dernier vient le premier.
- **Au doigt** : un glissement de côté sur l'anneau le fait suivre le doigt, puis, au lâcher, amène le projet suivant ou précédent (au-delà de 40 px), ou revient ; un glissement vertical change d'ancre comme ailleurs. Le sens du geste est décidé une fois, dès les 8 premiers pixels, avant que le navigateur ne fasse défiler : plus de côté que vertical, l'anneau tourne et la page reste immobile jusqu'au lâcher, même si le doigt dérive vers le haut ou le bas ; sinon la page défile et l'anneau ne bouge pas (9 novembre 2026). Les flèches restent en bas.
- **Carte en avant** : environ un quart de la largeur sur ordinateur, 78 % sur mobile ; anneau blanc et halo comme avant. Le survol garde le curseur « Voir le projet » et le léger soulèvement, et le clic ouvre l'étude de cas par la plongée (section 5.2). Les cartes de derrière ne s'ouvrent pas : leur clic fait tourner l'anneau ; au survol, elles s'éclairent un peu (plus opaques, moins floues), en fondu à l'entrée (450 ms) comme à la sortie (650 ms).
- **Cartel** : collé à la carte en avant, à sa droite sur ordinateur, en dessous sur mobile, aligné à gauche ; il monte de 10 px et s'efface dès que l'anneau tourne, puis revient avec le projet suivant.
- **Adresses** : `#projets` mène à l'anneau tel qu'il est ; `#<slug>` mène à l'anneau, ce projet en avant. Le sélecteur de langue garde le projet en avant.
- **Version allégée** : la cadence se juge aussi pendant que l'anneau tourne ; la liste reprend au projet en avant.

### 5.2 Les cartes et la plongée

Le tableau qui suit donne les places des cartes dans le parcours de projet en projet, remplacé par l'anneau ; leurs formats, le cartel, l'indice de clic et la plongée restent.

| #   | Projet                     | Côté   | Décalage horizontal | Décalage vertical | Largeur nette | Rotation (Y, Z) |
| --- | -------------------------- | ------ | ------------------- | ----------------- | ------------- | --------------- |
| 1   | La Fabrique des Mondes     | gauche | -27 %               | -6 %              | 38 %          | 12°, -1,5°      |
| 2   | What we play?              | droite | +25 %               | +8 %              | 32 %          | -10°, 2°        |
| 3   | Littérature & Combinatoire | gauche | -30 %               | +10 %             | 34 %          | 9°, 1°          |
| 4   | SNCF Wrapped               | droite | +28 %               | -9 %              | 30 %          | -12°, -2°       |
| 5   | Recoding                   | gauche | -24 %               | -2 %              | 36 %          | 11°, 1,5°       |
| 6   | Lyrix                      | droite | +31 %               | +5 %              | 33 %          | -9°, -1°        |
| 7   | Le Petit Prince            | gauche | -29 %               | +12 %             | 31 %          | 10°, 2°         |
| 8   | Obaine                     | droite | +26 %               | -7 %              | 35 %          | -11°, -1,5°     |

Décalages mesurés au moment où la carte est nette, depuis le centre de l'écran, en % de la largeur et de la hauteur (négatif : à gauche ou en haut). Rotations en convention CSS : un angle Y positif tourne la carte vers la droite, donc chaque carte fait face au centre. Les cartes gardent le format de la v2 (16:9, coins arrondis de 20 px) et son flottement (±12 px, sur 8 à 10,5 s).

- **Profondeur de champ** : nette dans une zone d'environ ±10 % autour de la distance de netteté ; au-delà, le flou croît jusqu'à 12 px. La planète suit la même règle : nette sur l'ouverture, floue dès que la caméra s'éloigne. Une carte qui arrive apparaît en fondu ; une carte qui s'éloigne descend jusqu'à une opacité d'environ 0,25.
- **Carte nette** : anneau blanc de 1 px à 55 % et léger halo blanc, comme le survol de la v2.
- **Cartel** : du côté du centre, 300 px de large au plus : titre (Libre Franklin 600, 28 px), tag (« 2024 — Three.js · génératif », Libre Franklin 600, 12 px, capitales), description courte (Manrope, 15 px). Il apparaît en 300 ms et s'efface en 200 ms.
- **Indice de clic** : sur ordinateur, au survol de la carte nette, la souris devient une loupe de verre dépoli de 104 px (fond blanc à 9 %, flou de 14 px, liseré clair, halo turquoise de l'accent) où « Voir le projet » s'écrit en capitales blanches (Libre Franklin 600, 11 px ; verre choisi par Grégoire le 30 novembre 2026 parmi dix propositions, à la place du dégradé de bleus) ; il apparaît en grandissant (300 ms). Au survol d'une carte voisine, le même disque, un peu plus petit (environ 80 px, choix de Grégoire du 30 novembre 2026), porte une flèche, celle des boutons de l'anneau : → vers le projet suivant, ← vers le précédent, selon le côté où elle se trouve, le plus court sur l'anneau (30 novembre 2026 ; flèche choisie par Grégoire plutôt que du texte). Sur mobile, sans survol, un rond sombre de 38 px s'affiche dans le coin bas droit de l'image de la carte nette, avec une flèche d'ouverture (↗) au trait de 1,5 px : la pastille « + Voir le projet », qui cachait le bas de l'image, a été remplacée le 29 octobre 2026 (choix de Grégoire parmi quatre variantes).
- **Survol** : la carte nette se soulève à peine (450 ms).
- **Clavier** : Tab passe d'un projet à l'autre dans l'ordre ; l'anneau tourne jusqu'au projet qui reçoit le focus ; Entrée l'ouvre.
- **Plongée** : au clic, la caméra repart vers l'avant pendant 0,9 s (`cubic-bezier(0.65, 0, 0.35, 1)`) ; la carte, redressée, vole droit à la place du média d'ouverture de l'étude de cas (toute la largeur, collée en haut, sous l'en-tête sur téléphone, en 16:9) en gardant son format du début à la fin, tout le reste s'efface en 300 ms, puis l'étude de cas s'ouvre autour d'elle. « Retour aux projets » joue l'inverse : l'étude de cas s'efface autour de l'image, qui revient dans sa carte pendant que le reste réapparaît, et rend le parcours à la même progression. « Projet suivant » ne plonge plus : depuis le 2 novembre 2026, les études de cas sont côte à côte (spec principale, section 5.4).
- **Projet suivant** : depuis une étude de cas, « Projet suivant » mène directement à l'étude suivante, sans repasser par le parcours : la page glisse vers la gauche et l'étude suivante arrive de la droite, et sur écran tactile on balaie d'une étude à l'autre, en boucle (décision de Grégoire, 2 novembre 2026, spec principale, section 5.4 ; la maquette faisait grandir l'image du projet suivant). Au retour, on retrouve la carte de ce projet dans le parcours.
- **Médias** : la couverture du projet, puis, pour une carte en vue, son aperçu en boucle, qui part de la couverture, démarre dès que la carte arrive (encore floutée, ou en entrant dans l'écran sur téléphone, 4 décembre 2026), continue pendant que la carte quitte l'avant et s'efface une fois qu'elle est floutée derrière ou sortie de l'écran (spec principale, section 7.3 ; les 7 projets depuis le 2 décembre 2026).

## 6. L'ouverture et ce qui reste à l'écran

- **Ouverture** : celle de la v2, épurée le 2 novembre 2026 (choix de Grégoire). La planète à gauche, sous la même lumière à toute heure (12 novembre 2026, spec principale 5.3) ; à droite le nom et le métier, « Développeur créatif » (« Creative Developer » en anglais), en Libre Franklin italique léger, qui ne change plus. Le métier animé, « Je code des images. » et la phrase d'accroche sont retirés ; la phrase reste la description de la page pour les moteurs de recherche.
- **Arrivée** (choisie par Grégoire le 2 novembre 2026, parmi six propositions) : au début d'une visite, l'écran est noir. La planète s'allume aussitôt (en 1,2 s ; à 0,3 s et en 1,7 s jusqu'au 17 novembre 2026, raccourci par Grégoire pour abréger le noir), sa lumière monte un peu au-delà de la normale puis se pose, sans faisceau ni clignotement ; la nuit se lève ensuite sur les étoiles, le ciel et le décor (à 1,1 s, en 2,4 s). Le nom puis le métier se posent lettre à lettre (à 1,5 et 2,05 s) : chaque lettre monte à sa place en se redressant et en devenant nette (1,1 s, `cubic-bezier(0.23, 1, 0.32, 1)`), pendant que le texte remonte de 12 px. L'en-tête et « Voir les projets » apparaissent enfin (à 3,1 s, en 0,9 s) : tout est en place vers 4,3 s. Un geste (molette, doigt, touche, clic, défilement) joue la suite six fois plus vite. L'arrivée attend l'image de la planète et les polices (1,5 s au plus), puis la planète vivante, pour qu'elle s'allume déjà animée (16 novembre 2026, choix de Grégoire, quitte à rester un peu plus longtemps dans le noir) : elle se charge pendant ce temps, son vent se levant en douceur (1,5 s), et l'arrivée part dès sa première image, ou dès que le parcours sait qu'elle garde son image (pas de GPU, appareil trop lent, pas de WebGL), 4 s au plus après le début de l'attente ; passé ce délai, ou après un geste, l'arrivée part sur l'image et la planète vivante prend le relais dès qu'elle est prête ; si son script ne tourne pas, l'ouverture apparaît d'elle-même après 7 s (au-delà de l'attente la plus longue de la planète vivante). Elle ne se joue qu'au début d'une visite sur l'ouverture : ni sur une autre ancre (le contact, un projet), ni en venant du site lui-même (changement de langue, navigation dans le site), ni sans le parcours (sans JavaScript, « réduire les animations », version légère), ni avec `?still=1`.
- **Texte** : reste net et immobile pendant que la planète commence à reculer, puis s'efface en fondu, avec une montée de quelques pixels, juste avant que le premier projet devienne net.
- **En-tête** : fixe pendant tout le parcours : le nom (retour à l'ouverture), Projets (premier projet), Contact (fin du parcours), FR/EN.
- **Passage par le noir** : tout clic sur un lien de l'en-tête (le nom, Projets, Contact, et sur mobile les liens du menu) passe par le noir, quelle que soit la distance : l'image s'éteint en 0,25 s (`cubic-bezier(0.32, 0, 0.67, 0)`), la caméra saute à destination, puis l'image revient en 0,35 s (`cubic-bezier(0.33, 1, 0.68, 1)`). Une étude de cas ouverte ou le menu se ferment dans le noir ; le lien « Contact » du bas d'une étude de cas fait de même. On arrive au contact directement sur la place assise, avec l'étoile filante d'accueil si elle n'a pas encore été vue. Déjà à destination, un clic ne fait rien. « Retour aux projets » garde la plongée inverse. Le même passage par le noir sert quand on vide la Corbeille de l'écran du bureau : la scène revient avec de nouvelles images au mur (spec du bureau, section 6).
- **Appel à l'action** : un seul, en bas au centre de l'ouverture, sur ordinateur comme sur téléphone : « Voir les projets » en petites capitales et un trait qui descend lentement, à 0,8 d'opacité pour ne pas rivaliser avec le nom (2 novembre 2026). Un clic fait glisser la caméra jusqu'au premier projet, comme un défilement ; l'appel disparaît au premier mouvement (et sort alors de l'ordre de tabulation). Sur un téléphone à l'écran court (barres du navigateur affichées), la planète rapetisse (360 px au plus, 220 px au moins) pour que le texte et l'appel tiennent sans se chevaucher ; l'appel se resserre sous 780 px de haut et ne garde que son trait sous 680 px (corrigé le 29 octobre 2026, signalé par Grégoire sur Brave).

## 7. La fin : le contact dans le vide

Cette fin est remplacée par le bureau (`2026-10-21-maquette-v3-bureau.md`) ; elle reste décrite ici pour mémoire.

- Après le dernier projet, la caméra continue de reculer ; les cartes passées s'éloignent vers la planète, devenue une petite lumière floue au centre ; les étoiles se raréfient.
- Le contact apparaît en fondu au centre-gauche : le libellé « Contact », « Vous recrutez, ou vous avez un projet ? » (Libre Franklin 500), l'email avec « Copier », LinkedIn, GitHub, CV, Instagram (le copyright a été retiré le 30 octobre 2026).
- Plus de photo, donc plus de crédit photo.
- Au survol de cette lumière (au toucher sur mobile), un minuscule libellé « B 612 » apparaît à côté, relié par un trait fin.
- Le compteur s'arrête sur sa valeur finale (environ 100 millions de km). C'est un point d'arrivée stable : on ne défile pas plus loin ; en remontant, on refait le trajet jusqu'à la planète.
- La scène du bureau remplacera plus tard cette fin.

## 8. Mobile

- Le même parcours au doigt, sur 390 × 844 : la planète en haut de l'ouverture, le texte en dessous.
- Les mêmes ancres qu'à l'ordinateur, au doigt.
- Les projets sont sur l'anneau (section 5.1), comme sur ordinateur : la carte en avant fait environ 78 % de la largeur, avec son cartel en dessous ; on change de projet en glissant de côté, ou par les flèches en bas (46 px, au-dessus de la zone de sécurité de l'écran). Le projet précédent et le suivant dépassent un peu des bords de l'écran, derrière la carte en avant, légèrement floutés (opacité 0,68) ; un toucher sur l'un d'eux fait tourner l'anneau ; les projets plus loin s'effacent (version « 1.5 », choisie par Grégoire le 5 décembre 2026 parmi quatre ; avant, les voisines restaient juste hors de l'écran). Leur vidéo ne démarre qu'à moins de 0,85 projet de l'avant, comme avant : elles montrent leur couverture. Avant le 4 novembre 2026, ils passaient près du centre l'un après l'autre, avec une alternance légère.
- Le menu plein écran de la v2, la même plongée, le contact au bureau.
- **Le menu s'ouvre comme on baisse la lumière d'un musée** : le fond de nuit couvre la scène en fondu (0,26 s), puis le nom et « Fermer », « Projets », « Contact » et les langues apparaissent en montant de 10 px, l'un après l'autre (0,32 s chacun, 50 ms d'écart, `cubic-bezier(0.23, 1, 0.32, 1)`). « Fermer » le referme en un seul fondu plus court (0,18 s), les mots restant en place ; un lien du menu le ferme dans le noir, avec le saut. Avec « Réduire les animations », les mots apparaissent sans monter.
- Si la cadence reste sous 40 images par seconde pendant les 3 premières secondes (le seuil de la spec principale), le site bascule sur une version allégée : la planète s'éloigne au début, puis les projets défilent en liste, sans 3D. Cette version n'est pas prototypée dans la maquette.

## 9. Animations réduites et accessibilité

- **« Réduire les animations »**, détecté automatiquement : ni recul, ni flottement, ni parallaxe. L'ouverture est fixe, les projets défilent en liste avec leur cartel toujours visible, le contact suit ; un fondu de 200 ms remplace la plongée.
- **Accessibilité** : tout est en HTML ; un lecteur d'écran lit les projets dans l'ordre puis le contact. La 3D et le flou sont décoratifs ; le cartel de la carte nette garde un contraste suffisant. Le défilement n'est jamais bloqué.

## 10. Hors périmètre

- Le vrai rendu WebGL : la maquette simule la 3D en CSS, avec les rendus de la planète ; le site, lui, utilisera Three.js.
- Les vidéos des projets, à fournir par Grégoire.
- La version allégée pour les téléphones lents.

## 11. À trancher à l'intégration

Ces deux points sont repris par la spec principale (section 7.4) :

- **Les cartes dans le site** : en HTML, en 3D CSS par-dessus la scène Three.js, comme dans la maquette, par défaut ; en plans WebGL avec texture vidéo, doublés d'un HTML invisible pour l'accessibilité, si le prototype de mesure (étape 1 de la spec principale) montre que flouter les vidéos en CSS coûte trop cher.
- **La plongée dans le site** : elle remplace la planète qui s'éloigne et s'assombrit. Le routeur d'Astro garde les scènes d'une page à l'autre ; une transition de vue nommée relie la carte au média d'ouverture de l'étude de cas, et la progression du parcours est gardée dans l'historique pour le retour.

## 12. Ordre de construction de la maquette

1. Le nouveau canevas et le composant de la scène, piloté par la progression.
2. Le parcours sur ordinateur : défilement interne, paliers, mise au point, cartels, compteur, ouverture.
3. La fin : le contact dans le vide.
4. La plongée et l'étude de cas.
5. Le parcours mobile.
6. Le storyboard.
7. La charte et le titre animé, repris de la v2.
