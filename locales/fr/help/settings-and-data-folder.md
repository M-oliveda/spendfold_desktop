Ouvrez les **Paramètres** depuis la barre latérale, le menu Fichier ou avec Ctrl+, (⌘, sur Mac).

## Pour tout le monde

- **Apparence** : la langue et le thème. Ils s'appliquent à toute l'application, écran de connexion compris. Vous pouvez aussi les changer depuis le menu Affichage.
- **Mot de passe** : changez votre propre mot de passe.
- **Dossier de données** : l'emplacement de vos données. **Ouvrir le dossier de données** l'affiche dans votre gestionnaire de fichiers.

## Pour les administrateurs

Les paramètres de l'application s'appliquent à tous les comptes :

- **Devise** : la devise de tous les montants. Elle ne peut changer que tant qu'il n'y a aucune dépense, car les montants sont enregistrés dans sa plus petite unité.
- **Titre des rapports** : imprimé en haut de chaque impression et PDF.
- **Verrouiller après inactivité** : activé ou non, de 1 à 120 minutes.
- **Rechercher les mises à jour au démarrage** : demande à GitHub si une version plus récente existe. Aucune donnée sur vous n'est envoyée, et le réglage s'applique au prochain lancement.

Choisissez **Enregistrer les paramètres** pour les appliquer. Les sauvegardes se trouvent aussi ici ; voir [Sauvegarde](help:backup).

## Le dossier de données

Le dossier de données est `Documents/Spendfold`. Il contient :

- `spendfold.db` : vos données chiffrées et les pièces jointes.
- `keyring.json` : les clés protégées qui les ouvrent. Les deux fichiers sont nécessaires ; l'un sans l'autre ne peut pas être ouvert.
- `preferences.json` : langue, thème et taille de la fenêtre.
- `logs` : des journaux techniques qui ne contiennent jamais de mots de passe, de montants ni de notes. Le menu Aide les ouvre.

Ne modifiez, ne déplacez et ne renommez pas ces fichiers pendant que Spendfold est ouvert. Pour transférer vos données sur un autre ordinateur, utilisez une [sauvegarde](help:backup).

## Mises à jour

Sous Windows et Linux (AppImage), Spendfold télécharge les nouvelles versions en arrière-plan et les installe avec votre accord. Sous macOS et avec le paquet .deb de Linux, il vous signale la nouvelle version et renvoie vers sa page de téléchargement.
