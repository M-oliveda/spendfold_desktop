Vos données sont enregistrées dans un seul fichier chiffré. Sans mot de passe valide ni clé de récupération, personne ne peut le lire, même avec le fichier en main.

## Fonctionnement

Spendfold chiffre les données avec une clé aléatoire. Cette clé n'est conservée que sous forme protégée, une fois par le mot de passe de chaque compte et une fois par la clé de récupération. Votre mot de passe n'est jamais enregistré. La connexion déverrouille la clé en mémoire ; le verrouillage ferme les données et efface la clé de la mémoire.

## Verrouillage

Spendfold se verrouille seul :

- après une période sans activité dans sa fenêtre (15 minutes, sauf si un administrateur l'a changé dans les Paramètres),
- quand l'ordinateur se met en veille ou que son écran se verrouille,
- quand vous choisissez **Verrouiller** (Ctrl+L, ⌘L sur Mac).

## Mot de passe oublié

- **Vous n'êtes pas administrateur ?** Demandez à un administrateur de réinitialiser votre mot de passe dans **Utilisateurs**.
- **Vous êtes administrateur ?** Sur l'écran de connexion, choisissez **Mot de passe oublié ?**, puis saisissez la clé de récupération et votre nom d'utilisateur pour choisir un nouveau mot de passe.

## La clé de récupération

La clé de récupération est affichée une fois, pendant la configuration. Conservez-la sur papier ou dans un gestionnaire de mots de passe, loin de cet ordinateur. Si elle a été perdue ou vue par quelqu'un d'autre, un administrateur peut en créer une nouvelle dans **Utilisateurs** ; l'ancienne cesse aussitôt de fonctionner.

**Si tous les mots de passe et la clé de récupération sont perdus, personne ne peut récupérer les données.** Spendfold n'a pas de porte dérobée. Gardez aussi une [sauvegarde](help:backup) récente ; elle s'ouvre avec les mots de passe et la clé de récupération valides au moment où elle a été faite.

## Bonnes habitudes

- Utilisez un mot de passe long et différent pour chaque compte.
- Verrouillez Spendfold quand vous quittez l'ordinateur.
- Ne placez pas le dossier de données dans un dossier partagé ou public. Les dossiers synchronisés comme OneDrive ou iCloud Drive fonctionnent, mais n'ouvrez jamais les mêmes données depuis deux ordinateurs à la fois.
