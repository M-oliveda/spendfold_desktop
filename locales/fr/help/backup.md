Une sauvegarde est un seul fichier contenant toutes vos données, pièces jointes et comptes, toujours chiffrés. Spendfold ne fait pas de sauvegarde tout seul : exportez-en une régulièrement et gardez des copies ailleurs que sur cet ordinateur, par exemple sur un disque externe.

Seuls les administrateurs peuvent exporter et importer des sauvegardes, depuis **Paramètres → Sauvegarde**.

## Exporter

1. Choisissez **Exporter une sauvegarde…**.
2. Choisissez où enregistrer le fichier. Il porte un nom comme `Spendfold-backup-2026-12-31.spendfold`.
3. Attendez que Spendfold indique que la sauvegarde est enregistrée. Avec beaucoup de données et de pièces jointes, cela peut prendre un moment.

La sauvegarde ne s'ouvre qu'avec un mot de passe ou la clé de récupération valides au moment où elle a été faite. Une sauvegarde doit faire moins de 4 Gio.

## Importer

Importer **remplace toutes les données actuelles** par celles de la sauvegarde : enregistrements, pièces jointes et comptes.

1. Choisissez **Importer une sauvegarde…** et sélectionnez le fichier `.spendfold`.
2. Spendfold le vérifie et affiche sa date, la version qui l'a créé et sa taille.
3. Saisissez le nom d'utilisateur et le mot de passe d'un **administrateur actif de la sauvegarde**, tels qu'ils étaient lors de sa création.
4. Choisissez **Remplacer les données par la sauvegarde**.

Spendfold vérifie toute la sauvegarde avant de toucher à vos données. En cas d'échec, il remet vos données précédentes et rien ne change. Après un import, Spendfold se verrouille ; connectez-vous avec un compte de la sauvegarde.

Les fichiers remplacés restent dans le dossier de données avec un nom se terminant par `.previous` jusqu'à l'import suivant. Ne supprimez ni ne renommez les fichiers de ce dossier sans savoir ce que vous faites.

## Quand un import est refusé

Le message indique un code : [SPF-5001](help:error-codes/SPF-5001) (pas une sauvegarde), [SPF-5002](help:error-codes/SPF-5002) (endommagée), [SPF-5003](help:error-codes/SPF-5003) (créée par une version plus récente) ou [SPF-5008](help:error-codes/SPF-5008) (pas un administrateur de la sauvegarde). Voir [Codes d'erreur](help:error-codes) pour savoir que faire.
