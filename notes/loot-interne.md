# BUTIN OPÉRATIONNEL — creds de rebond (depuis /root/notes.txt sur srv-dmz)
# Capture : F7-loot-notes-creds.png

Migration interne:
  hote        : srv-internal
  utilisateur : svc
  mot de passe: Svc-e21-bf331dd7

# Usage : ces identifiants servent au PIVOT vers le réseau interne (Partie B, F8->F11).
# srv-internal n'est PAS joignable directement depuis Kali -> rebond via srv-dmz compromis.

# --- TOPOLOGIE RESEAU (recon depuis srv-dmz) ---
# srv-dmz (pivot) a 2 cartes reseau :
#   eth0 = 172.19.0.2/16  -> reseau DMZ   (passerelle 172.19.0.1 = hote Kali)
#   eth1 = 172.18.0.3/16  -> reseau INTERNE
# srv-internal = 172.18.0.2  (joignable depuis srv-dmz via eth1, ping OK 4.5ms)
# Sous-reseau a router dans le tunnel : 172.18.0.0/16
# => Kali n'a pas de route vers 172.18.0.0/16 : il faut un REBOND via srv-dmz.
