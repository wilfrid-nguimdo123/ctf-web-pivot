const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, ImageRun,
} = require("docx");

const CAP = path.join(__dirname, "..", "captures");

// ---------- colors ----------
const NAVY = "1F3864", BLUE = "2E74B5", GREY = "595959", LGREY = "808080";
const RED = "C00000", ORANGE = "C55A11", GOLD = "BF8F00";
const GREEN_B = "2E7D32", GREEN_F = "EAF4EC";
const AMBER_B = "C55A11", AMBER_F = "FCEFE3";
const BLUEBX_B = "2E74B5", BLUEBX_F = "EAF1FA";

// ---------- image helper ----------
function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
function img(file, caption) {
  const p = path.join(CAP, file); const { w, h } = pngSize(p);
  const maxW = 580; const s = w > maxW ? maxW / w : 1;
  const out = [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 },
    children: [new ImageRun({ type: "png", data: fs.readFileSync(p), transformation: { width: Math.round(w * s), height: Math.round(h * s) } })] })];
  if (caption) out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 },
    children: [new TextRun({ text: "▲ " + caption, italics: true, size: 16, color: LGREY })] }));
  return out;
}

// ---------- text helpers ----------
const P = (t, o = {}) => new Paragraph({ spacing: { after: o.after ?? 120 }, alignment: o.align, children: Array.isArray(t) ? t : [new TextRun({ text: t, size: o.size })] });
const runs = (arr, o = {}) => new Paragraph({ spacing: { after: o.after ?? 120 }, children: arr });

function secHead(num, title) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, pageBreakBefore: true, spacing: { after: 160 },
    children: [
      new TextRun({ text: ` ${num} `, bold: true, color: "FFFFFF", size: 28, shading: { type: ShadingType.CLEAR, fill: NAVY } }),
      new TextRun({ text: "  " + title, bold: true, color: NAVY, size: 32 }),
    ],
  });
}
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
// small-caps style label (grey, letter-spaced look)
const slabel = (t) => new Paragraph({ spacing: { before: 100, after: 40 }, children: [new TextRun({ text: t.toUpperCase(), bold: true, color: LGREY, size: 17 })] });

function code(lines) {
  return lines.map((ln, i) => new Paragraph({
    spacing: { before: i === 0 ? 40 : 0, after: i === lines.length - 1 ? 140 : 0 },
    shading: { type: ShadingType.CLEAR, fill: "1E1E1E" },
    border: { left: { style: BorderStyle.SINGLE, size: 20, color: BLUE, space: 6 } },
    children: [new TextRun({ text: ln || " ", font: "Consolas", size: 18, color: "E6E6E6" })],
  }));
}

function box(kind, title, bodyRuns) {
  const map = { green: [GREEN_B, GREEN_F], amber: [AMBER_B, AMBER_F], blue: [BLUEBX_B, BLUEBX_F] };
  const [bc, fc] = map[kind];
  const kids = [];
  if (title) kids.push(new Paragraph({ spacing: { after: 40 }, shading: { type: ShadingType.CLEAR, fill: fc },
    children: [new TextRun({ text: title.toUpperCase(), bold: true, color: bc, size: 17 })] }));
  kids.push(new Paragraph({ spacing: { after: 0 }, shading: { type: ShadingType.CLEAR, fill: fc },
    children: Array.isArray(bodyRuns) ? bodyRuns : [new TextRun({ text: bodyRuns, size: 19 })] }));
  // wrap with left border on each paragraph
  return kids.map((p, i) => {
    p.options = p.options || {};
    return new Paragraph({
      ...{},
      spacing: p.properties ? undefined : undefined,
    });
  }), kids2(kind, title, bodyRuns, bc, fc);
}
function kids2(kind, title, bodyRuns, bc, fc) {
  const out = [];
  if (title) out.push(new Paragraph({
    spacing: { before: 60, after: 20 }, shading: { type: ShadingType.CLEAR, fill: fc },
    border: { left: { style: BorderStyle.SINGLE, size: 24, color: bc, space: 8 }, top: { style: BorderStyle.SINGLE, size: 2, color: fc, space: 6 } },
    children: [new TextRun({ text: title.toUpperCase(), bold: true, color: bc, size: 17 })],
  }));
  out.push(new Paragraph({
    spacing: { before: title ? 0 : 60, after: 40 }, shading: { type: ShadingType.CLEAR, fill: fc },
    border: { left: { style: BorderStyle.SINGLE, size: 24, color: bc, space: 8 }, bottom: { style: BorderStyle.SINGLE, size: 2, color: fc, space: 6 } },
    children: Array.isArray(bodyRuns) ? bodyRuns : [new TextRun({ text: bodyRuns, size: 19 })],
  }));
  return out;
}
const callout = (kind, title, body) => kids2(kind, title, body, { green: GREEN_B, amber: AMBER_B, blue: BLUEBX_B }[kind], { green: GREEN_F, amber: AMBER_F, blue: BLUEBX_F }[kind]);

const bullet = (t) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: Array.isArray(t) ? t : [new TextRun(t)] });
const numstep = (n, t) => new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: n + ". ", bold: true, color: BLUE }), ...(Array.isArray(t) ? t : [new TextRun(t)])] });

function sevColor(s) { return s === "Critique" ? RED : s === "Élevée" ? ORANGE : s === "Moyenne" ? GOLD : LGREY; }

// ---------- generic table ----------
function mkTable(widths, header, rows, opts = {}) {
  const cell = (t, i, o = {}) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    verticalAlign: "center",
    children: (Array.isArray(t) ? t : [new Paragraph({ children: [new TextRun({ text: String(t), bold: o.bold, color: o.color || "000000", size: o.size || 18 })] })]),
  });
  const trows = [new TableRow({ tableHeader: true, children: header.map((hc, i) => cell(hc, i, { fill: NAVY, bold: true, color: "FFFFFF", size: 18 })) })];
  rows.forEach((r, ri) => trows.push(new TableRow({
    children: r.map((c, i) => {
      if (c && c.__cell) return cell(c.content, i, { fill: ri % 2 ? "F2F5FA" : undefined, ...c.opts });
      return cell(c, i, { fill: ri % 2 ? "F2F5FA" : undefined });
    }),
  })));
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows: trows });
}

// ========================= FINDINGS DATA =========================
const findings = [
  {
    id: "V-01", titre: "Injection de commande (exécution de code à distance)", sev: "Critique", cvss: "9.8",
    vector: "AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H", cwe: "CWE-78", owasp: "A03:2021 – Injection", mitre: "T1190, T1059",
    affecte: "Application DVWA — page « Command Injection » ; serveur srv-dmz (172.19.0.2).",
    description: "Le champ « Ping a device » insère l'adresse saisie directement dans une commande système, sans aucun filtrage. En ajoutant un séparateur de commandes (;), il devient possible d'exécuter des commandes arbitraires sur le serveur, avec les droits du service web (www-data).",
    impact: "Exécution de code à distance = prise de contrôle du serveur. En clair pour un décideur : un attaquant peut lancer ses propres programmes sur votre serveur, lire des fichiers, voler des données et s'en servir de tremplin vers le reste du réseau. C'est le point de départ de toute la compromission observée.",
    demarche: [
      { k: "p", v: "On confirme d'abord que l'exécution de code fonctionne (preuve de concept) en demandant l'identité du compte courant :" },
      { k: "code", v: ["127.0.0.1; id"] },
      { k: "p", v: "Le serveur répond uid=33(www-data) : la commande injectée est bien exécutée. On énumère ensuite le système à la recherche de fichiers de drapeau :" },
      { k: "code", v: ["127.0.0.1; find / -iname '*flag*' 2>/dev/null"] },
      { k: "p", v: "Parmi les résultats, on relie le nom au contexte : /var/www/.foothold.flag (« foothold » = premier accès), que l'on lit." },
      { k: "img", v: ["F4-rce-foothold.png", "RCE confirmé (www-data) et lecture du flag de premier accès"] },
      { k: "flag", v: "FLAG{foothold_e21_02115b} — premier accès serveur (F4)" },
    ],
    remediation: ["Ne jamais construire de commande système à partir d'une entrée utilisateur.", "Si une commande est indispensable, utiliser une API dédiée (sans shell), une liste blanche stricte des valeurs acceptées et un échappement des arguments.", "Exécuter le service web avec le strict minimum de privilèges."],
    verif: "Injecter « ; id » ne renvoie plus la sortie d'une commande ; seules les adresses valides sont acceptées.",
  },
  {
    id: "V-02", titre: "Injection SQL (extraction de la base de données)", sev: "Critique", cvss: "9.1",
    vector: "AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N", cwe: "CWE-89", owasp: "A03:2021 – Injection", mitre: "T1190",
    affecte: "Application DVWA — page « SQL Injection » (niveau Low) ; base MySQL « dvwa ».",
    description: "Le paramètre « id » est concaténé dans la requête SQL sans contrôle. Une injection de type UNION permet de greffer sa propre requête sur celle de l'application et d'extraire des données arbitraires de la base.",
    impact: "Lecture de n'importe quelle donnée de la base : identifiants, informations clients, secrets applicatifs. Pour un décideur : un attaquant peut aspirer le contenu de votre base de données depuis une simple page web.",
    demarche: [
      { k: "step", v: ["Inventaire des tables via information_schema :"] },
      { k: "code", v: ["1' UNION SELECT table_name,2 FROM information_schema.tables -- -"] },
      { k: "impasse", v: "Tentative sans résultat exploitable : le compte applicatif est bridé, l'inventaire ne renvoie que les tables « users » et « guestbook ». La table contenant le flag n'apparaît pas. → On réoriente la démarche : plutôt que de lister, on devine un nom de table plausible." },
      { k: "step", v: ["Hypothèse d'un nom de table métier : « ctf_secret », puis extraction :"] },
      { k: "code", v: ["1' UNION SELECT flag, id FROM ctf_secret -- -"] },
      { k: "impasse", v: "Deuxième impasse : la requête renvoie « Table 'dvwa.ctf_secret' doesn't exist ». Diagnostic : un bouton « Create / Reset Database » de DVWA avait réinitialisé la base et effacé la table. → Correctif environnement : redémarrage du conteneur pour re-semer la donnée (sudo docker compose restart dmz-web), puis on rejoue l'injection." },
      { k: "step", v: ["Extraction réussie après remise en état :"] },
      { k: "img", v: ["F3-sqli-ctf_secret.png", "Injection UNION : extraction du flag depuis la table ctf_secret"] },
      { k: "flag", v: "FLAG{sqli_e21_a740b6} — base de données (F3)" },
    ],
    remediation: ["Utiliser des requêtes paramétrées (prepared statements) : jamais de concaténation d'entrée dans une requête.", "Appliquer le moindre privilège au compte applicatif de la base.", "Filtrer et typer les paramètres (ici, « id » doit être un entier)."],
    verif: "L'ajout de « ' OR '1'='1 » ne modifie plus la réponse ; les paramètres non entiers sont rejetés.",
  },
  {
    id: "V-03", titre: "Identifiants réutilisés — mouvement latéral vers le réseau interne", sev: "Élevée", cvss: "8.1",
    vector: "AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:N", cwe: "CWE-522, CWE-798", owasp: "A07:2021 – Identification/Authentification", mitre: "T1552.001, T1021.004",
    affecte: "Serveur interne srv-internal (172.18.0.2) — compte « svc ».",
    description: "Des identifiants valides pour le serveur interne étaient stockés en clair dans un fichier du serveur DMZ (/root/notes.txt). Réutilisés tels quels en SSH, ils ouvrent un accès direct au serveur interne, sans exploiter de nouvelle faille.",
    impact: "Franchissement de la frontière DMZ → réseau interne (mouvement latéral). Une fois un serveur compromis, les secrets qu'il contient contaminent le reste du système d'information.",
    demarche: [
      { k: "p", v: "Les identifiants proviennent du butin de srv-dmz (voir V-04). On les rejoue en SSH depuis la machine d'attaque :" },
      { k: "code", v: ["ssh svc@172.18.0.2    # mot de passe : Svc-e21-bf331dd7"] },
      { k: "impasse", v: "Impasse technique rencontrée : SSH refuse la connexion avec « REMOTE HOST IDENTIFICATION HAS CHANGED » — la clé d'hôte avait changé (conteneur recréé). Dans un vrai contexte c'est un signal d'alerte (MITM) ; ici c'est bénin. → On purge l'ancienne empreinte puis on se reconnecte." },
      { k: "img", v: ["F9-impasse-cle-hote-changee.png", "Impasse : clé d'hôte SSH changée (conteneur recréé)"] },
      { k: "code", v: ["ssh-keygen -f ~/.ssh/known_hosts -R 172.18.0.2", "ssh svc@172.18.0.2"] },
      { k: "p", v: "Connexion réussie : on obtient un shell « svc » sur srv-internal (Alpine). Le flag se lit dans le dossier personnel." },
      { k: "img", v: ["F9-user-flag.png", "Shell svc@srv-internal et lecture de user.flag"] },
      { k: "flag", v: "FLAG{svc_e21_0be8b6} — accès serveur interne (F9)" },
    ],
    remediation: ["Ne jamais stocker de mots de passe en clair sur un serveur : utiliser un coffre de secrets.", "Utiliser des comptes et secrets dédiés, non réutilisés d'une machine à l'autre.", "Privilégier des clés SSH avec passphrase et une rotation régulière."],
    verif: "Aucun identifiant exploitable ne subsiste en clair sur disque ; les creds du butin ne permettent plus de connexion.",
  },
  {
    id: "V-04", titre: "Élévation de privilèges via sudo mal configuré (find) — srv-dmz", sev: "Élevée", cvss: "7.8",
    vector: "AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H", cwe: "CWE-250, CWE-269", owasp: "A05:2021 – Mauvaise configuration", mitre: "T1548.003",
    affecte: "Serveur srv-dmz — passage du compte www-data à root.",
    description: "Le compte www-data est autorisé à exécuter /usr/bin/find en tant que root sans mot de passe (NOPASSWD). Or find dispose de l'option -exec qui lance une commande arbitraire : on obtient donc un shell root (technique référencée GTFOBins).",
    impact: "Contrôle total (root) du serveur DMZ : lecture de tous les fichiers, récupération du butin administrateur et des identifiants d'accès au réseau interne. C'est le pivot central de l'attaque.",
    demarche: [
      { k: "step", v: ["On vérifie les droits sudo du compte web :"] },
      { k: "code", v: ["127.0.0.1; sudo -l", "# -> (root) NOPASSWD: /usr/bin/find"] },
      { k: "step", v: ["On liste /root en root (dossier interdit à www-data : la réussite prouve l'élévation) :"] },
      { k: "code", v: ["127.0.0.1; sudo find /root -type f -exec ls -la {} \\;"] },
      { k: "img", v: ["F6-F7-root-listing.png", "Listing de /root en root via sudo find (impossible pour www-data)"] },
      { k: "step", v: ["On lit les fichiers de drapeau :"] },
      { k: "code", v: ["127.0.0.1; sudo find /root -name '*flag*' -exec cat {} \\;"] },
      { k: "img", v: ["F6-F7-root-flags.png", "Lecture des flags root : root.flag (F6) et hidden.flag (F7)"] },
      { k: "flag", v: "FLAG{root_e21_dbb450} — compte admin serveur (F6)  |  FLAG{rootloot_e21_cd087f} — butin admin (F7)" },
      { k: "p", v: "La fouille de /root livre aussi /root/notes.txt, contenant les identifiants de rebond vers le serveur interne — clé de toute la Partie B (voir V-03)." },
      { k: "img", v: ["F7-loot-notes-creds.png", "notes.txt : identifiants de rebond vers srv-internal (butin opérationnel)"] },
    ],
    remediation: ["Retirer la règle NOPASSWD sur find.", "N'autoriser en sudo aucun binaire capable d'évasion de shell (find, awk, vi, tar… — cf. GTFOBins).", "Appliquer le moindre privilège : le service web ne doit disposer d'aucun sudo."],
    verif: "« sudo -l » pour www-data ne liste plus aucun binaire exploitable.",
  },
  {
    id: "V-05", titre: "Élévation de privilèges via sudo mal configuré (awk) — srv-internal", sev: "Élevée", cvss: "7.8",
    vector: "AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H", cwe: "CWE-250, CWE-269", owasp: "A05:2021 – Mauvaise configuration", mitre: "T1548.003",
    affecte: "Serveur srv-internal (Alpine) — passage du compte svc à root.",
    description: "Le compte svc peut exécuter /usr/bin/awk en tant que root sans mot de passe (NOPASSWD). awk possède la fonction system() qui exécute une commande système : on lui fait ouvrir un shell, qui hérite des droits root.",
    impact: "Contrôle total (root) du serveur interne et accès au butin final. L'ensemble du périmètre interne tombe.",
    demarche: [
      { k: "step", v: ["Énumération des voies d'escalade. On commence par chercher l'outil d'élévation :"] },
      { k: "code", v: ["doas -l"] },
      { k: "impasse", v: "Impasse : « doas: not found ». Alpine n'a pas toujours doas installé. → On teste l'alternative classique, sudo." },
      { k: "step", v: ["Vérification des droits sudo :"] },
      { k: "code", v: ["sudo -l", "# -> (root) NOPASSWD: /usr/bin/awk"] },
      { k: "img", v: ["F10-sudo-l-awk.png", "Impasse doas puis sudo -l : awk autorisé en root (NOPASSWD)"] },
      { k: "step", v: ["Exploitation GTFOBins : awk ouvre un shell root :"] },
      { k: "code", v: ["sudo awk 'BEGIN {system(\"/bin/sh\")}'", "id   # -> uid=0(root)", "cat /root/root.flag"] },
      { k: "img", v: ["F10-root-flag.png", "Shell root via awk (uid=0) et lecture de root.flag"] },
      { k: "flag", v: "FLAG{introot_e21_3b509e} — admin serveur interne (F10)" },
      { k: "step", v: ["Post-exploitation : fouille des dossiers cachés du home root :"] },
      { k: "code", v: ["ls -la /root/.secret", "cat /root/.secret/final.flag"] },
      { k: "img", v: ["F11-final-flag.png", "Butin final dans /root/.secret : CTF terminé (11/11)"] },
      { k: "flag", v: "FLAG{final_e21_b79e83} — butin final (F11)" },
    ],
    remediation: ["Retirer la règle NOPASSWD sur awk.", "Proscrire en sudo tout binaire générique à capacité d'évasion (GTFOBins).", "Auditer régulièrement le fichier sudoers de chaque hôte."],
    verif: "« sudo -l » pour svc ne liste plus aucun binaire exploitable.",
  },
  {
    id: "V-06", titre: "Secrets en clair dans le fichier de configuration", sev: "Moyenne", cvss: "6.5",
    vector: "AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N", cwe: "CWE-312, CWE-538", owasp: "A05:2021 – Mauvaise configuration", mitre: "T1552.001",
    affecte: "Serveur srv-dmz — /var/www/html/config/config.inc.php.",
    description: "Le fichier de configuration de l'application regroupe des secrets (identifiants de la base de données et donnée sensible), lisibles par le service web. Toute exécution de code ou lecture de fichier les expose.",
    impact: "Divulgation des secrets applicatifs dès qu'un accès en lecture est obtenu : les identifiants de la base et d'autres secrets peuvent servir à approfondir l'intrusion.",
    demarche: [
      { k: "impasse", v: "Première piste écartée (trouvaille fortuite) : le flag fuitait aussi dans un commentaire HTML en haut de page. C'est une fuite réelle, mais ce n'est pas une démarche représentative d'un test ciblé. → On reprend proprement en lisant le fichier de configuration via l'exécution de code (V-01)." },
      { k: "img", v: ["F5-config-leak.png", "Piste initiale écartée : le secret fuite aussi en commentaire HTML (non représentatif)"] },
      { k: "step", v: ["Lecture ciblée du fichier de configuration via RCE :"] },
      { k: "code", v: ["127.0.0.1; cat /var/www/html/config/config.inc.php", "127.0.0.1; grep -rin flag /var/www/html/config/"] },
      { k: "img", v: ["F5-config-file-read.png", "Lecture de config.inc.php via RCE : secrets de configuration"] },
      { k: "flag", v: "FLAG{config_e21_b77631} — secrets de configuration (F5)" },
    ],
    remediation: ["Stocker les secrets hors du webroot, avec des droits de lecture restreints au strict nécessaire.", "Utiliser des variables d'environnement ou un coffre de secrets plutôt qu'un fichier en clair.", "Ne jamais laisser de secret dans le code HTML renvoyé au client."],
    verif: "Le service web ne peut plus lire les secrets ; aucune donnée sensible n'apparaît dans les réponses HTTP.",
  },
  {
    id: "V-07", titre: "Fuite d'informations (robots.txt & listing de répertoire)", sev: "Moyenne", cvss: "5.3",
    vector: "AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N", cwe: "CWE-200, CWE-548", owasp: "A05:2021 – Mauvaise configuration", mitre: "T1595, T1083",
    affecte: "Serveur web exposé — fichier robots.txt et répertoire /dev_backup.",
    description: "Le fichier robots.txt divulgue un chemin sensible (/dev_backup), et ce répertoire a le listing automatique activé : son contenu est visible et téléchargeable sans authentification.",
    impact: "Facilite la cartographie du site par un attaquant et donne accès à des fichiers non référencés (sauvegardes, données). C'est la porte d'entrée de la reconnaissance.",
    demarche: [
      { k: "step", v: ["Reconnaissance passive : lecture de robots.txt et des en-têtes HTTP."] },
      { k: "code", v: ["curl -s  http://<cible>/robots.txt", "curl -sI http://<cible>/"] },
      { k: "img", v: ["F1-recon-robots.png", "robots.txt : flag en commentaire + répertoire /dev_backup révélé"] },
      { k: "flag", v: "FLAG{recon_e21_2b69be} — reconnaissance (F1)" },
      { k: "step", v: ["On suit la piste /dev_backup, dont le listing est activé, et on lit le fichier exposé :"] },
      { k: "code", v: ["curl -s http://<cible>/dev_backup/", "curl -s http://<cible>/dev_backup/flag.txt"] },
      { k: "img", v: ["F2-dev_backup.png", "Listing du répertoire /dev_backup et lecture de flag.txt"] },
      { k: "flag", v: "FLAG{hidden_e21_11dad8} — ressource non référencée (F2)" },
    ],
    remediation: ["Désactiver le listing automatique des répertoires (autoindex off).", "Retirer les sauvegardes et fichiers de travail du webroot.", "Limiter robots.txt au strict nécessaire : il ne doit pas servir d'inventaire des chemins sensibles."],
    verif: "/dev_backup renvoie 403/404 sans listing ; robots.txt ne divulgue plus de chemin sensible.",
  },
  {
    id: "V-08", titre: "Segmentation réseau insuffisante & bannière de service divulgante", sev: "Moyenne", cvss: "5.3",
    vector: "AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N", cwe: "CWE-200, CWE-923", owasp: "A05:2021 – Mauvaise configuration", mitre: "T1046, T1590",
    affecte: "Réseau interne 172.18.0.0/16 ; service SSH de srv-internal.",
    description: "Le serveur DMZ dispose d'une route directe vers le réseau interne (cloisonnement insuffisant), et la bannière SSH du serveur interne divulgue une information sensible avant même l'authentification.",
    impact: "Facilite le rebond vers le réseau interne et la reconnaissance. Une bannière bavarde renseigne l'attaquant sans qu'il ait à s'authentifier.",
    demarche: [
      { k: "step", v: ["Reconnaissance interne depuis le RCE de srv-dmz : cartographie des interfaces et des routes."] },
      { k: "code", v: ["127.0.0.1; ip -4 addr ; ip route"] },
      { k: "p", v: "srv-dmz possède deux cartes : eth0 (172.19.0.2, DMZ) et eth1 (172.18.0.3, interne) ; la cible srv-internal est en 172.18.0.2 sur 172.18.0.0/16." },
      { k: "img", v: ["F8-topologie-ip-route.png", "Recon interne : srv-dmz a 2 cartes, cible interne en 172.18.0.2"] },
      { k: "p", v: "En contexte réel, ce sous-réseau n'est joignable que par srv-dmz : on monterait un pivot (tunnel Ligolo-ng) pour router le trafic de l'attaquant à travers la machine compromise. Ici, le lab étant mono-VM, les deux réseaux sont des bridges Docker de l'hôte : la machine d'attaque route déjà vers l'interne (vérifié par ping). Le pivot est donc natif." },
      { k: "code", v: ["ping -c1 172.18.0.2", "nmap -sV -T4 172.18.0.2"] },
      { k: "img", v: ["F8-nmap-srv-internal.png", "nmap : seul SSH (22) ouvert sur srv-internal"] },
      { k: "step", v: ["À la connexion SSH, la bannière affiche le flag avant authentification :"] },
      { k: "img", v: ["F8-F9-ssh-banner-login.png", "Bannière SSH pré-auth : FLAG{net_e21_63dc49} (F8), puis connexion (F9)"] },
      { k: "flag", v: "FLAG{net_e21_63dc49} — accès réseau interne (F8)" },
    ],
    remediation: ["Cloisonner DMZ et réseau interne par un pare-feu n'autorisant que les flux strictement nécessaires.", "Retirer toute information sensible des bannières de service.", "Surveiller les connexions DMZ → interne (détection de rebond)."],
    verif: "La DMZ ne peut plus joindre librement l'interne ; la bannière SSH est neutre.",
  },
];

// ---- réordonner les fiches dans l'ordre chronologique de l'attaque (F1 -> F11) ----
const chrono = { "V-07": 1, "V-02": 2, "V-01": 3, "V-06": 4, "V-04": 5, "V-08": 6, "V-03": 7, "V-05": 8 };
const flagsOf = { "V-01": "F4", "V-02": "F3", "V-03": "F9", "V-04": "F6 – F7", "V-05": "F10 – F11", "V-06": "F5", "V-07": "F1 – F2", "V-08": "F8" };
findings.forEach((f) => { f.flags = flagsOf[f.id]; f._ord = chrono[f.id]; });
findings.sort((a, b) => a._ord - b._ord);
findings.forEach((f, i) => { f.id = "V-0" + (i + 1); });

// ========================= SYNTHESIS / REMEDIATION DATA =========================
const synthRows = findings.map((f) => [
  { __cell: 1, content: f.id, opts: { bold: true, color: NAVY } },
  f.titre,
  { __cell: 1, content: f.flags, opts: { bold: true, color: GREY } },
  { __cell: 1, content: f.sev, opts: { bold: true, color: sevColor(f.sev) } },
  { __cell: 1, content: f.cvss, opts: { bold: true } },
]);

const remRows = [
  ["P1", "Corriger l'injection de commande (bannir l'exécution de commandes système issues d'une entrée)", "V-03", "Moyen", "Équipe dev"],
  ["P1", "Corriger l'injection SQL (requêtes paramétrées, moindre privilège)", "V-02", "Moyen", "Équipe dev"],
  ["P1", "Retirer les règles sudo NOPASSWD sur find et awk", "V-05, V-08", "Faible", "Sysadmin"],
  ["P2", "Supprimer les secrets en clair (config + notes.txt) et déployer un coffre de secrets", "V-04, V-07", "Moyen", "Dev + Sysadmin"],
  ["P2", "Cloisonner DMZ ↔ réseau interne par pare-feu", "V-06", "Moyen", "Réseau"],
  ["P3", "Désactiver le listing de répertoire et nettoyer robots.txt", "V-01", "Faible", "Sysadmin"],
  ["P3", "Durcir la bannière SSH et les en-têtes de service", "V-06", "Faible", "Sysadmin"],
].map((r) => [{ __cell: 1, content: r[0], opts: { bold: true, color: r[0] === "P1" ? RED : r[0] === "P2" ? ORANGE : GOLD } }, r[1], r[2], r[3], r[4]]);

// chaîne d'attaque
const chain = [
  ["Reconnaissance", "Lecture de robots.txt et des en-têtes → flag de reconnaissance et découverte du répertoire /dev_backup."],
  ["Ressource exposée", "/dev_backup listé → lecture d'un fichier non référencé (flag)."],
  ["Injection SQL", "Extraction de la base de données via une injection UNION (flag)."],
  ["Exécution de code", "Injection de commande sur la page « Command Injection » → shell www-data sur srv-dmz (flag premier accès)."],
  ["Secrets de config", "Lecture du fichier de configuration via l'exécution de code → secrets applicatifs (flag)."],
  ["Root srv-dmz", "sudo find (NOPASSWD) → élévation en root sur le serveur DMZ (flag)."],
  ["Butin & pivot", "Fouille de /root → butin administrateur (flag) ET identifiants d'accès au réseau interne (notes.txt)."],
  ["Accès réseau interne", "Reconnaissance interne + bannière SSH → accès au réseau 172.18.0.0/16 (flag)."],
  ["Accès serveur interne", "SSH sur srv-internal avec les identifiants réutilisés → shell svc (flag)."],
  ["Root srv-internal", "sudo awk (NOPASSWD) → élévation en root sur le serveur interne (flag)."],
  ["Butin final", "Fouille de /root/.secret → butin final (flag). Compromission totale du périmètre."],
];

// annexe flags
const annexeFlags = [
  ["F1", "Reconnaissance", "FLAG{recon_e21_2b69be}", "F1-recon-robots.png", "5"],
  ["F2", "Ressource non référencée", "FLAG{hidden_e21_11dad8}", "F2-dev_backup.png", "8"],
  ["F3", "Base de données", "FLAG{sqli_e21_a740b6}", "F3-sqli-ctf_secret.png", "12"],
  ["F4", "Premier accès serveur", "FLAG{foothold_e21_02115b}", "F4-rce-foothold.png", "12"],
  ["F5", "Secrets de configuration", "FLAG{config_e21_b77631}", "F5-config-file-read.png", "8"],
  ["F6", "Compte admin serveur", "FLAG{root_e21_dbb450}", "F6-F7-root-flags.png", "15"],
  ["F7", "Butin administrateur", "FLAG{rootloot_e21_cd087f}", "F6-F7-root-flags.png", "8"],
  ["F8", "Accès réseau interne", "FLAG{net_e21_63dc49}", "F8-F9-ssh-banner-login.png", "6"],
  ["F9", "Accès serveur interne", "FLAG{svc_e21_0be8b6}", "F9-user-flag.png", "10"],
  ["F10", "Admin serveur interne", "FLAG{introot_e21_3b509e}", "F10-root-flag.png", "12"],
  ["F11", "Butin final", "FLAG{final_e21_b79e83}", "F11-final-flag.png", "4"],
];

// ========================= RENDER FINDINGS =========================
function renderFinding(f) {
  const out = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1, pageBreakBefore: true, spacing: { after: 60 },
      children: [new TextRun({ text: `${f.id}  ${f.titre}`, bold: true, color: NAVY, size: 28 })],
    }),
    runs([
      new TextRun({ text: f.sev.toUpperCase(), bold: true, color: "FFFFFF", size: 18, shading: { type: ShadingType.CLEAR, fill: sevColor(f.sev) } }),
      new TextRun({ text: `   CVSS 3.1 : ${f.cvss}`, bold: true, size: 19 }),
      new TextRun({ text: `  —  ${f.vector}`, font: "Consolas", size: 16, color: GREY }),
    ], { after: 40 }),
    runs([
      new TextRun({ text: f.cwe, bold: true, color: BLUE, size: 18 }),
      new TextRun({ text: `   ·   ${f.owasp}`, size: 18, color: GREY }),
      new TextRun({ text: `   ·   MITRE ATT&CK : ${f.mitre}`, size: 18, color: GREY }),
    ], { after: 40 }),
    runs([
      new TextRun({ text: "Drapeaux couverts : ", bold: true, color: NAVY, size: 18 }),
      new TextRun({ text: f.flags, bold: true, font: "Consolas", size: 18, color: RED }),
    ], { after: 120 }),
    slabel("Affecté"), P(f.affecte),
    slabel("Description"), P(f.description),
    slabel("Impact"), P(f.impact),
    h2("Démarche d'exploitation (preuve)"),
  ];
  let stepN = 0;
  for (const b of f.demarche) {
    if (b.k === "p") out.push(P(b.v));
    else if (b.k === "step") { stepN++; out.push(numstep(stepN, b.v[0])); }
    else if (b.k === "code") out.push(...code(b.v));
    else if (b.k === "img") out.push(...img(b.v[0], b.v[1]));
    else if (b.k === "impasse") out.push(...callout("amber", "Tentative sans succès → réorientation", b.v));
    else if (b.k === "flag") out.push(...callout("green", "Flag obtenu", [new TextRun({ text: b.v, bold: true, font: "Consolas", size: 18, color: GREEN_B })]));
  }
  out.push(slabel("Remédiation"));
  f.remediation.forEach((r) => out.push(bullet(r)));
  out.push(...callout("blue", "Vérification", f.verif));
  return out;
}

// ========================= DOCUMENT =========================
const children = [
  // ---------- TITLE ----------
  new Paragraph({ spacing: { before: 1400 } }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "RAPPORT DE TEST D'INTRUSION", bold: true, color: NAVY, size: 56 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: "CTF — Compromission d'une application web et rebond en réseau interne", size: 26, color: BLUE })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 300 }, border: { top: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 10 }, bottom: { style: BorderStyle.SINGLE, size: 6, color: BLUE, space: 10 } }, children: [new TextRun({ text: "Objectif atteint : 11 / 11 drapeaux  —  100 / 100 points", bold: true, size: 26, color: RED })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 700 }, children: [new TextRun({ text: "Auteur : Nguimdo Wilfrid (élève n°21)", size: 24 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Environnement : Kali Linux (VMware) — laboratoire Docker mono-VM", size: 20, color: GREY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Date : 20 novembre 2026  ·  Version 1.0", size: 20, color: GREY })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 500 }, children: [new TextRun({ text: "Document confidentiel — exercice pédagogique en environnement isolé", italics: true, size: 18, color: LGREY })] }),

  // ---------- SOMMAIRE ----------
  secHead("", "Sommaire"),
  ...[
    "1.  Résumé exécutif",
    "2.  Périmètre & méthodologie",
    "3.  Synthèse des vulnérabilités",
    "4.  Détail des vulnérabilités (V-01 à V-08)",
    "5.  Chaîne d'attaque",
    "6.  Plan de remédiation",
    "7.  Conclusion",
    "Annexe — Récapitulatif des 11 drapeaux",
  ].map((t) => new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: t, size: 22, color: NAVY })] })),

  // ---------- 1. RÉSUMÉ EXÉCUTIF ----------
  secHead("1", "Résumé exécutif"),
  P("Un test d'intrusion a été mené sur un environnement de type CTF reproduisant une application web exposée (DVWA) et un serveur interne accessible par rebond. L'objectif était d'évaluer, du point de vue d'un attaquant, jusqu'où une personne non autorisée pouvait pénétrer le système."),
  P([new TextRun({ text: "Résultat : le périmètre a été entièrement compromis. ", bold: true }), new TextRun("En partant d'un simple accès web, il a été possible de prendre le contrôle total (administrateur) du serveur exposé, puis de rebondir vers le réseau interne et d'y prendre le contrôle total du serveur interne. Un attaquant aurait pu voler l'intégralité des données, modifier l'application et s'installer durablement sur l'infrastructure.")]),
  P([new TextRun({ text: "Huit vulnérabilités ont été identifiées : deux critiques, trois élevées et trois moyennes. ", bold: true }), new TextRun("La cause principale est l'absence de validation des données reçues par l'application, combinée à des droits d'administration (sudo) trop permissifs et à des secrets stockés en clair.")]),
  ...callout("green", "Risque global", [new TextRun({ text: "Élevé. ", bold: true, color: GREEN_B, size: 19 }), new TextRun({ text: "Les failles s'exploitent avec des outils web courants et s'enchaînent jusqu'à la compromission totale. Trois actions prioritaires suffiraient à casser l'essentiel du risque : corriger les injections, durcir les droits sudo, et supprimer les secrets en clair tout en cloisonnant le réseau.", size: 19 })]),
  h2("Trois actions prioritaires"),
  numstep(1, [new TextRun({ text: "Corriger les injections (SQL et commande)", bold: true }), new TextRun(" — requêtes paramétrées et interdiction d'exécuter des commandes système à partir d'une entrée utilisateur. Casse les deux vulnérabilités critiques.")]),
  numstep(2, [new TextRun({ text: "Durcir les droits d'administration", bold: true }), new TextRun(" — retirer les autorisations sudo sans mot de passe sur des outils détournables (find, awk). Casse les deux élévations vers root.")]),
  numstep(3, [new TextRun({ text: "Protéger les secrets et cloisonner le réseau", bold: true }), new TextRun(" — supprimer les mots de passe stockés en clair et empêcher le serveur exposé d'atteindre librement le réseau interne. Casse le vol de butin et le rebond.")]),

  // ---------- 2. PÉRIMÈTRE & MÉTHODOLOGIE ----------
  secHead("2", "Périmètre & méthodologie"),
  h2("Périmètre testé"),
  mkTable([2600, 2800, 3800], ["Actif", "Adresse", "Nature"], [
    ["Application web DVWA", "http://<cible>:8080", "Application web vulnérable, exposée en DMZ"],
    ["Serveur DMZ (srv-dmz)", "172.19.0.2", "Hôte Linux hébergeant l'application"],
    ["Serveur interne (srv-internal)", "172.18.0.2", "Hôte Alpine, réseau interne (par rebond)"],
  ]),
  P(" ", { after: 40 }),
  h2("Hors périmètre"),
  bullet("La machine d'attaque (Kali), l'hyperviseur VMware et l'infrastructure Docker hôte."),
  bullet("Toute action destructrice (déni de service, suppression de données)."),
  h2("Conditions et type de test"),
  P("Test en grey box : l'architecture du laboratoire est connue et l'application DVWA est configurée au niveau de sécurité « Low ». La méthodologie suit les phases PTES (reconnaissance, exploitation, élévation de privilèges, mouvement latéral, post-exploitation) et s'appuie sur le Top 10 OWASP et le guide OWASP WSTG pour la partie applicative. Les techniques observées sont rattachées au référentiel MITRE ATT&CK. Outils principaux : navigateur, curl, nmap, client SSH, utilitaires système."),
  ...callout("blue", "Pourquoi un référentiel", "Rattacher chaque constat à un cadre reconnu (PTES, OWASP, MITRE ATT&CK) rend le test reproductible et crédible : la démarche suit une logique documentée, et non « au feeling »."),
  h2("Limites du test"),
  P("Les tests ont été réalisés en environnement de laboratoire isolé, sans impact réel. L'environnement étant mono-VM, le réseau interne est nativement routable depuis la machine d'attaque : en production, cette étape nécessiterait un pivot (tunnel Ligolo-ng) depuis le serveur compromis. L'absence d'un constat ne prouve pas l'absence de vulnérabilité ; les résultats reflètent l'état de l'environnement à la date du test."),

  // ---------- 3. SYNTHÈSE ----------
  secHead("3", "Synthèse des vulnérabilités"),
  P("Huit vulnérabilités, présentées dans l'ordre de la progression de l'attaque (drapeaux F1 à F11). La colonne « Flags » indique les drapeaux obtenus en exploitant chaque faille :"),
  mkTable([900, 4300, 1300, 1700, 1000], ["ID", "Vulnérabilité", "Flags", "Criticité", "CVSS"], synthRows),
  P(" ", { after: 20 }),
  runs([new TextRun({ text: "Répartition : ", bold: true }), new TextRun({ text: "2 critiques", bold: true, color: RED }), new TextRun(" · "), new TextRun({ text: "3 élevées", bold: true, color: ORANGE }), new TextRun(" · "), new TextRun({ text: "3 moyennes", bold: true, color: GOLD }), new TextRun("  (total : 11 drapeaux capturés, 100/100).")]),

  // ---------- 4. DÉTAIL ----------
  secHead("4", "Détail des vulnérabilités"),
  P("Les fiches suivent l'ordre chronologique de l'attaque (du drapeau F1 au drapeau F11). Chacune présente le constat (CVSS, CWE, référentiels), l'élément affecté, la description, l'impact, puis la démarche d'exploitation pas à pas — tentatives infructueuses comprises, avec les captures de preuve — et enfin la remédiation assortie d'une vérification.", { after: 40 }),
  ...findings.flatMap(renderFinding),

  // ---------- 5. CHAÎNE D'ATTAQUE ----------
  secHead("5", "Chaîne d'attaque"),
  P("Les vulnérabilités ne sont pas indépendantes : c'est leur enchaînement qui rend l'impact critique. Scénario reconstitué de bout en bout :"),
  ...chain.map((c, i) => new Paragraph({ spacing: { after: 80 }, children: [
    new TextRun({ text: ` ${i + 1} `, bold: true, color: "FFFFFF", shading: { type: ShadingType.CLEAR, fill: NAVY } }),
    new TextRun({ text: "  " + c[0] + " — ", bold: true, color: NAVY }),
    new TextRun({ text: c[1] }),
  ] })),
  ...callout("amber", "Enseignement clé", "Une faille moyenne (fuite d'information) devient critique une fois chaînée : reconnaissance → injection → exécution de code → root → vol d'identifiants → rebond → root interne. Casser un seul maillon tôt dans la chaîne (les injections) neutralise l'essentiel du risque."),

  // ---------- 6. PLAN DE REMÉDIATION ----------
  secHead("6", "Plan de remédiation"),
  P("Actions classées par priorité. Chaque action indique le constat traité, l'effort estimé et le responsable suggéré."),
  mkTable([1100, 4600, 1500, 1100, 1900], ["Priorité", "Action", "Constat", "Effort", "Responsable"], remRows),
  P(" ", { after: 20 }),
  ...callout("amber", "Une remédiation actionnable", "Chaque recommandation dit quoi faire et comment vérifier que c'est fait (ligne « Vérification » de chaque fiche). Idéalement, associer à chaque action un responsable et une échéance : sans cela, le plan reste lettre morte."),

  // ---------- 7. CONCLUSION ----------
  secHead("7", "Conclusion"),
  P("L'ensemble des objectifs a été atteint : les 11 drapeaux ont été capturés (100/100), démontrant une compromission totale du périmètre, du serveur web exposé jusqu'au serveur interne. L'attaque n'a nécessité que des techniques et outils standards, ce qui confirme la criticité des constats."),
  P("La compromission repose sur un enchaînement de vulnérabilités et de mauvaises configurations, chacune ouvrant la suivante. Les corrections prioritaires (injections, droits sudo, secrets et cloisonnement) suffisent à briser cette chaîne et à réduire drastiquement le risque. La valeur de l'exercice tient autant aux drapeaux obtenus qu'à la démarche suivie : reconnaissance méthodique, exploitation prouvée par capture, et documentation des impasses rencontrées."),
  new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: "Rapport rédigé par Nguimdo Wilfrid (élève n°21) — exercice pédagogique en environnement de laboratoire isolé. Les identifiants figurant dans ce document appartiennent au laboratoire et n'ont aucune validité en dehors de celui-ci.", italics: true, color: LGREY, size: 18 })] }),

  // ---------- ANNEXE ----------
  secHead("", "Annexe — Récapitulatif des 11 drapeaux"),
  mkTable([900, 3400, 3200, 900], ["#", "Intitulé", "Drapeau", "Pts"],
    annexeFlags.map((r) => [{ __cell: 1, content: r[0], opts: { bold: true, color: NAVY } }, r[1], { __cell: 1, content: r[2], opts: { color: RED } }, r[4]])),
  P(" ", { after: 20 }),
  runs([new TextRun({ text: "Partie A — Web & serveur DMZ : ", bold: true }), new TextRun("F1 à F7 (68 pts).  "), new TextRun({ text: "Partie B — Réseau interne par rebond : ", bold: true }), new TextRun("F8 à F11 (32 pts).")]),
];

const doc = new Document({
  creator: "Nguimdo Wilfrid",
  title: "Rapport de test d'intrusion — CTF",
  styles: {
    default: {
      document: { run: { font: "Calibri", size: 21, color: "222222" } },
      heading1: { run: { font: "Calibri", size: 30, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true } },
      heading2: { run: { font: "Calibri", size: 24, bold: true, color: BLUE }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true } },
    },
  },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(path.join(__dirname, "Rapport_Pentest_CTF_Nguimdo_Wilfrid.docx"), buf);
  console.log("OK -> Rapport_Pentest_CTF_Nguimdo_Wilfrid.docx (" + buf.length + " octets)");
});
