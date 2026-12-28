# Le serveur de Super Pom Kart

Tout tourne sur un VPS Debian, à l'adresse https://super-pom.goelff.be.

- `apache.conf` : le site, dans `/etc/apache2/sites-available/super-pom.goelff.be.conf`. `sudo certbot --apache -d super-pom.goelff.be --redirect` ajoute ensuite le HTTPS et la redirection.
- `turnserver.conf` : le relais des parties à deux (coturn), dans `/etc/turnserver.conf`.
- `super-pom-coturn.sh` : dans `/etc/letsencrypt/renewal-hooks/deploy/` ; recopie le certificat pour coturn à chaque renouvellement.
- Ports ouverts dans `ufw` : 3478/udp, 8443/tcp, 49160 à 49260/udp.

Changer le mot de passe du relais : dans `/etc/turnserver.conf`, puis `sudo systemctl restart coturn`, et dans `src/reseau.js`.

## Déploiement automatique

À chaque envoi sur `main`, `.github/workflows/vps.yml` se connecte au VPS, qui lance `deploy.sh` : récupérer le code dans `~/dev/super-pom`, compiler, copier dans `/var/www/super-pom.goelff.be/public_html`. Si la compilation échoue, le site ne change pas.

- Le script est lancé depuis le dépôt, `~/dev/super-pom/serveur/deploy.sh`, et se met à jour avec lui. Si une version cassée est envoyée : envoyer la correction, puis `git pull` à la main sur le VPS.
- La clé SSH de GitHub (secret `VPS_DEPLOY_KEY`) ne peut lancer que ce script : dans `~/.ssh/authorized_keys`, sa ligne commence par `restrict,command="/home/thib/dev/super-pom/serveur/deploy.sh"`. Retirer cette ligne coupe l'accès.
