# Le serveur de Super Pom Kart

Tout tourne sur un VPS Debian, à l'adresse https://super-pom.goelff.be.

- `apache.conf` : le site, dans `/etc/apache2/sites-available/super-pom.goelff.be.conf`. `sudo certbot --apache -d super-pom.goelff.be --redirect` ajoute ensuite le HTTPS et la redirection.
- `turnserver.conf` : le relais des parties à deux (coturn), dans `/etc/turnserver.conf`.
- `super-pom-coturn.sh` : dans `/etc/letsencrypt/renewal-hooks/deploy/` ; recopie le certificat pour coturn à chaque renouvellement.
- Ports ouverts dans `ufw` : 3478/udp, 8443/tcp, 49160 à 49260/udp.

Changer le mot de passe du relais : dans `/etc/turnserver.conf`, puis `sudo systemctl restart coturn`, et dans `src/reseau.js`.
