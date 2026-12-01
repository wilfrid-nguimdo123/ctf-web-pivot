# CTF — Compromission web & rebond en réseau interne

> 🔒 **Dépôt privé.** Ce dépôt est un **corrigé** de CTF : il contient les drapeaux (flags),
> les identifiants du laboratoire et la méthode complète. À garder privé.
> Environnement de laboratoire **isolé et strictement pédagogique**.

**Résultat : 11 / 11 drapeaux — 100 / 100 points.**

Exercice de type *Capture The Flag* orienté test d'intrusion : à partir d'un simple accès web
(application **DVWA** exposée en DMZ), compromission complète du serveur, puis **rebond** vers un
réseau interne jusqu'à la prise de contrôle totale du serveur interne.

La notation portait avant tout sur la **démarche** : chaque drapeau est documenté avec le
raisonnement, les commandes, une **preuve (capture d'écran)** et les **tentatives infructueuses**.

---

## 🗺️ Environnement & topologie

```
   [ KALI (attaquant) ]
        │  voit la DMZ (172.19.0.0/16) + l'appli sur :8080
        ▼
   [ srv-dmz ]  eth0 = 172.19.0.2 (DMZ)      ← DVWA, compromis jusqu'à root
                eth1 = 172.18.0.3 (interne)
        ▼
   [ srv-internal ] = 172.18.0.2 (Alpine)    ← cible finale, atteinte par rebond
```

- **srv-dmz** : héberge DVWA (niveau *Low*), exposé sur `http://<cible>:8080`.
- **srv-internal** : serveur Alpine sur un réseau interne, atteignable uniquement via `srv-dmz`.
- Lab **mono-VM** (conteneurs Docker sur une même VM Kali) : le réseau interne est nativement
  routable. En production, cette étape nécessiterait un **pivot** (tunnel Ligolo-ng).

---

## 🧭 Méthodologie

Phases PTES : **reconnaissance → exploitation → élévation de privilèges → mouvement latéral →
post-exploitation**. Référentiels : OWASP Top 10 / WSTG, MITRE ATT&CK, CVSS 3.1, CWE.
Principe directeur : *un flag sans preuve ne compte pas*.

---

## 🚩 Les 11 drapeaux

| #   | Étape | Drapeau | Vecteur | Pts |
|-----|-------|---------|---------|-----|
| F1  | Reconnaissance | `FLAG{recon_e21_2b69be}` | `robots.txt` + en-têtes HTTP | 5 |
| F2  | Ressource non référencée | `FLAG{hidden_e21_11dad8}` | directory listing `/dev_backup` | 8 |
| F3  | Base de données | `FLAG{sqli_e21_a740b6}` | injection SQL UNION | 12 |
| F4  | Premier accès serveur | `FLAG{foothold_e21_02115b}` | injection de commande (RCE) | 12 |
| F5  | Secrets de configuration | `FLAG{config_e21_b77631}` | lecture `config.inc.php` via RCE | 8 |
| F6  | Compte admin serveur | `FLAG{root_e21_dbb450}` | `sudo find` (GTFOBins) | 15 |
| F7  | Butin administrateur | `FLAG{rootloot_e21_cd087f}` | fouille `/root` → creds internes | 8 |
| F8  | Accès réseau interne | `FLAG{net_e21_63dc49}` | recon interne + bannière SSH | 6 |
| F9  | Accès serveur interne | `FLAG{svc_e21_0be8b6}` | SSH (identifiants réutilisés) | 10 |
| F10 | Admin serveur interne | `FLAG{introot_e21_3b509e}` | `sudo awk` (GTFOBins) | 12 |
| F11 | Butin final | `FLAG{final_e21_b79e83}` | fouille `/root/.secret` | 4 |

**Partie A (web & srv-dmz)** : F1–F7 (68 pts) · **Partie B (rebond & srv-internal)** : F8–F11 (32 pts).

---

## ⚔️ Chaîne d'attaque (résumé)

1. **Reconnaissance** — `curl robots.txt` révèle un flag et le répertoire `/dev_backup`.
2. **Ressource exposée** — `/dev_backup` listé → lecture de `flag.txt`.
3. **Injection SQL** — `1' UNION SELECT flag,id FROM ctf_secret -- -` extrait le flag de la base.
4. **RCE** — `127.0.0.1; <cmd>` sur la page *Command Injection* → shell `www-data`.
5. **Secrets** — lecture de `/var/www/html/config/config.inc.php` via RCE.
6. **Root srv-dmz** — `sudo -l` → `NOPASSWD: /usr/bin/find` → `sudo find /root -exec cat {} \;`.
7. **Butin & pivot** — `/root/notes.txt` livre les identifiants SSH internes (`svc`).
8. **Accès réseau interne** — recon (`ip addr`/`ip route`), scan `nmap`, flag dans la bannière SSH.
9. **Accès srv-internal** — `ssh svc@172.18.0.2` avec les identifiants réutilisés.
10. **Root srv-internal** — `sudo -l` → `NOPASSWD: /usr/bin/awk` → `sudo awk 'BEGIN{system("/bin/sh")}'`.
11. **Butin final** — `cat /root/.secret/final.flag`.

> **Impasses documentées** (la démarche compte) : inventaire SQL bridé → nom de table deviné ;
> table effacée par un *Reset DB* → redémarrage du conteneur ; clé d'hôte SSH changée →
> `ssh-keygen -R` ; `doas` absent → repli sur `sudo`. Détail complet dans le rapport et
> [`notes/tracker.md`](notes/tracker.md).

---

## 🧰 Outils

`curl` · `nmap` · injection SQL (UNION / `information_schema`) · webshell / RCE ·
`sudo -l` + GTFOBins (`find`, `awk`) · SSH · Ligolo-ng (pivot, contexte réel) · `hashcat` (annexe).

---

## 📂 Structure du dépôt

```
ctf-web-pivot/
├── README.md                 ← ce writeup
├── rapport/                  ← rapport d'audit complet (.docx, 25 pages)
├── captures/                 ← 21 captures d'écran (preuves par flag + impasses)
├── scripts/
│   └── generer-rapport.js    ← génère le rapport (Node.js + docx)
└── notes/
    ├── tracker.md            ← suivi des flags + démarche détaillée
    └── loot-interne.md       ← butin (identifiants de rebond) et topologie
```

## ⚙️ Régénérer le rapport

```bash
cd scripts
npm install docx            # si nécessaire
node generer-rapport.js     # produit Rapport_Pentest_CTF_Nguimdo_Wilfrid.docx
```
(Le script attend le dossier `captures/` au même niveau — ajuster le chemin `CAP` si besoin.)

---

## 👤 Auteur

**Wilfrid Nguimdo** (élève n°21) — exercice pédagogique, environnement isolé.
Les identifiants présents dans ce dépôt appartiennent au laboratoire et n'ont aucune validité ailleurs.
