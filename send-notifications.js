// ================================================
// KLIKOO Store — Notifications Push Quotidiennes
// ================================================
// Cron: 0 15 * * * node send-notifications.js
// (15h UTC = 16h Maroc UTC+1)
//
// Ce script envoie chaque jour à 16h:
//  • Un produit du jour avec prix réduit
//  • Des messages fêtes islamiques & nationales
//  • Des messages d'anniversaire personnalisés
//  • Des rappels tombola (1er, avant-dernier, dernier jour)
// ================================================

const admin = require('firebase-admin');
const fs    = require('fs');
const path  = require('path');

// ================================================
// INITIALISATION FIREBASE
// Support GitHub Actions (env var) + fichier local
// ================================================
if (!admin.apps.length) {
  let credential;
  if (process.env.FIREBASE_KEY) {
    // GitHub Actions : clé dans variable d'environnement
    credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY));
  } else {
    // Serveur local : fichier serviceAccountKey.json
    credential = admin.credential.cert(require('./serviceAccountKey.json'));
  }
  admin.initializeApp({ credential });
}

// ================================================
// PRODUITS DU JOUR — Rotation automatique
// ⚠️ Remplacer par tes vrais produits + images Cloudinary
// ================================================
const PRODUITS = [
  {
    nom: "Écouteurs Bluetooth Pro",
    prix: "299 DH", ancienPrix: "450 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Montre Connectée Sport",
    prix: "499 DH", ancienPrix: "750 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Sac à Dos Imperméable",
    prix: "189 DH", ancienPrix: "320 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Chargeur Rapide 65W",
    prix: "149 DH", ancienPrix: "250 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Lampe LED Bureau",
    prix: "129 DH", ancienPrix: "200 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Cafetière Turque Premium",
    prix: "219 DH", ancienPrix: "380 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Parfum Oriental Oud",
    prix: "349 DH", ancienPrix: "550 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Aspirateur Sans Fil",
    prix: "599 DH", ancienPrix: "899 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Mixeur Blender Pro",
    prix: "259 DH", ancienPrix: "399 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Tapis de Sport Yoga",
    prix: "99 DH", ancienPrix: "180 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Lunettes de Soleil Premium",
    prix: "199 DH", ancienPrix: "350 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Chaussures de Sport",
    prix: "399 DH", ancienPrix: "650 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Sac à Main Cuir",
    prix: "449 DH", ancienPrix: "700 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  },
  {
    nom: "Power Bank 20000mAh",
    prix: "179 DH", ancienPrix: "280 DH",
    image: "https://klikoo.ma/icon-512x512.png",
    url: "https://klikoo.ma/#products"
  }
];

// ================================================
// TITRES DES NOTIFICATIONS QUOTIDIENNES
// Varient aléatoirement pour éviter la répétition
// ================================================
const TITRES_PRODUIT = [
  "🛍️ Offre de 16h — Produit du jour KLIKOO !",
  "⏰ 16h ! Votre deal quotidien vous attend 👇",
  "🔥 Offre exclusive — aujourd'hui seulement !",
  "💛 Produit du jour à prix choc sur KLIKOO !",
  "🎯 Votre offre quotidienne vient d'arriver !",
  "⚡ Flash Deal KLIKOO — 24h seulement !",
  "🏷️ Prix réduit aujourd'hui — KLIKOO Store !"
];

// ================================================
// FÊTES ISLAMIQUES & NATIONALES MAROCAINES
// Dates 2026 — Mettre à jour chaque année
// ================================================
const FETES = [
  {
    nom: "Ramadan Kareem",
    debut: "2026-02-18", fin: "2026-03-19",
    titre: "رمضان كريم 🌙",
    body: "كل عام وأنتم بخير — Ramadan Moubarak à tous nos clients ! Des offres spéciales Ramadan vous attendent 🌙✨",
    url: "https://klikoo.ma/#products",
    action: "🌙 Offres Ramadan"
  },
  {
    nom: "Laylat Al-Qadr",
    debut: "2026-03-14", fin: "2026-03-15",
    titre: "ليلة القدر 🌟",
    body: "ليلة القدر خير من ألف شهر 🌟 تقبل الله دعاءكم — Offres bénies jusqu'à l'aube !",
    url: "https://klikoo.ma/#products",
    action: "🌟 Offres Spéciales"
  },
  {
    nom: "Eid Al-Fitr",
    debut: "2026-03-20", fin: "2026-03-22",
    titre: "عيد الفطر المبارك 🎉",
    body: "تقبل الله منا ومنكم — Aïd Moubarak ! 🎊 Profitez de nos offres spéciales Aïd Al-Fitr !",
    url: "https://klikoo.ma/#products",
    action: "🎉 Cadeaux Aïd"
  },
  {
    nom: "Eid Al-Adha",
    debut: "2026-05-27", fin: "2026-05-29",
    titre: "عيد الأضحى المبارك 🐑",
    body: "تقبل الله منا ومنكم — Aïd Al-Adha Moubarak ! 🐑 De belles offres pour célébrer ensemble !",
    url: "https://klikoo.ma/#products",
    action: "🐑 Offres Aïd Al-Adha"
  },
  {
    nom: "Ras As-Sana Al-Hijria",
    debut: "2026-07-17", fin: "2026-07-18",
    titre: "رأس السنة الهجرية 🌙",
    body: "كل عام وأنتم بخير بمناسبة رأس السنة الهجرية 🌙 عام مبارك وسعيد على الجميع !",
    url: "https://klikoo.ma/#products",
    action: "🌙 Bonne Année Hijri"
  },
  {
    nom: "Fête du Trône",
    debut: "2026-07-30", fin: "2026-07-31",
    titre: "عيد العرش المجيد 🇲🇦",
    body: "بمناسبة عيد العرش المجيد — كل عام والمغرب بألف خير 🇲🇦 KLIKOO يهنئ جميع المغاربة !",
    url: "https://klikoo.ma/#products",
    action: "🇲🇦 Offres Fête du Trône"
  },
  {
    nom: "Mawlid An-Nabawi",
    debut: "2026-09-04", fin: "2026-09-05",
    titre: "المولد النبوي الشريف ﷺ",
    body: "بمناسبة المولد النبوي الشريف 🌹 كل عام وأنتم بخير — Offres bénies pour cette occasion !",
    url: "https://klikoo.ma/#products",
    action: "🌹 Offres Mawlid"
  },
  {
    nom: "Fête de l'Indépendance",
    debut: "2026-11-18", fin: "2026-11-19",
    titre: "عيد الاستقلال 🇲🇦",
    body: "بمناسبة عيد الاستقلال — كل عام والمغرب بألف خير 🇲🇦 فخورون بوطننا الحبيب !",
    url: "https://klikoo.ma/#products",
    action: "🇲🇦 Offres Indépendance"
  }
];

// ================================================
// MESSAGES ANNIVERSAIRE CLIENTS
// ================================================
const MSG_ANNIVERSAIRE = [
  {
    titre: "🎂 Joyeux Anniversaire de KLIKOO !",
    body: "Mabrouk {prenom} ! 🎉 Votre boutique préférée vous souhaite un joyeux anniversaire — -20% sur toute la boutique aujourd'hui !"
  },
  {
    titre: "🎉 Bon Anniversaire {prenom} !",
    body: "عيد ميلاد سعيد 🎂 KLIKOO Store vous offre -20% aujourd'hui pour votre anniversaire ! Un cadeau vous attend !"
  },
  {
    titre: "🎁 Surprise Anniversaire KLIKOO !",
    body: "Mabrouk {prenom} 🥳 Un cadeau spécial vous attend sur klikoo.ma — -20% toute la journée pour votre anniversaire !"
  }
];

// ================================================
// TOMBOLA
// ================================================
const MSG_TOMBOLA = {
  inscription: {
    titre:  "🎰 Tombola KLIKOO — C'est parti !",
    body:   "Nouveau mois, nouvelle tombola ! Chaque achat = 1 ticket 🎟️ Gagnez 2000 DH ce mois-ci !",
    action: "🎟️ Je participe !"
  },
  rappel: {
    titre:  "⏰ Demain c'est le tirage — 2000 DH !",
    body:   "Dernière chance ! Commandez aujourd'hui pour avoir vos tickets avant le tirage 🎰",
    action: "🛍️ Commander maintenant"
  },
  tirage: {
    titre:  "🎰 TIRAGE AU SORT CE SOIR — 2000 DH !",
    body:   "Le grand jour est arrivé ! Le gagnant sera annoncé ce soir sur klikoo.ma 🍀 Bonne chance à tous !",
    action: "🏆 Voir le tirage"
  }
};

// ================================================
// FONCTIONS UTILITAIRES
// ================================================

function getFeteAujourdhui() {
  const today = new Date().toISOString().split('T')[0];
  return FETES.find(f => today >= f.debut && today <= f.fin) || null;
}

function getTombolaEvent() {
  const today   = new Date();
  const day     = today.getDate();
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  if (day === 1)           return 'inscription';
  if (day === lastDay - 1) return 'rappel';
  if (day === lastDay)     return 'tirage';
  return null;
}

function getAnniversairesAujourdhui(tokens) {
  const birthdaysFile = path.join(__dirname, 'birthdays.json');
  if (!fs.existsSync(birthdaysFile)) return [];
  const birthdays = JSON.parse(fs.readFileSync(birthdaysFile, 'utf8'));
  const today = new Date();
  const todayMD = `${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  return birthdays.filter(b => b.dateNaissance && b.fcmToken && b.dateNaissance.slice(5) === todayMD);
}

function getTokens() {
  const tokensFile = path.join(__dirname, 'tokens.json');
  if (!fs.existsSync(tokensFile)) {
    fs.writeFileSync(tokensFile, '[]');
    return [];
  }
  try { return JSON.parse(fs.readFileSync(tokensFile, 'utf8')) || []; }
  catch(e) { return []; }
}

function supprimerTokensInvalides(tokens, invalides) {
  if (!invalides.length) return;
  const tokensFile = path.join(__dirname, 'tokens.json');
  const cleaned = tokens.filter(t => !invalides.includes(t));
  fs.writeFileSync(tokensFile, JSON.stringify(cleaned, null, 2));
  console.log(`🧹 ${invalides.length} tokens invalides supprimés — ${cleaned.length} restants`);
}

async function envoyerBatch(tokens, notification, webpushOpts, logLabel) {
  if (!tokens.length) return { success: 0, failed: 0, invalides: [] };

  const batchSize = 500;
  let success = 0, failed = 0;
  const invalides = [];

  for (let i = 0; i < tokens.length; i += batchSize) {
    const batch = tokens.slice(i, i + batchSize);
    try {
      const res = await admin.messaging().sendEachForMulticast({
        tokens: batch,
        notification,
        webpush: webpushOpts
      });
      success += res.successCount;
      failed  += res.failureCount;

      res.responses.forEach((r, idx) => {
        if (!r.success && r.error?.code === 'messaging/registration-token-not-registered') {
          invalides.push(batch[idx]);
        }
      });
    } catch (err) {
      console.error(`❌ Erreur batch ${i/batchSize + 1}:`, err.message);
    }
  }

  console.log(`${logLabel} → ✅ ${success} | ❌ ${failed}`);
  return { success, failed, invalides };
}

// ================================================
// LOGIQUE PRINCIPALE
// ================================================
async function main() {
  const tokens = getTokens();
  console.log(`\n🔔 KLIKOO Notifications — ${new Date().toLocaleString('fr-MA', {timeZone:'Africa/Casablanca'})}`);
  console.log(`👥 Abonnés actifs : ${tokens.length}`);

  if (!tokens.length) {
    console.log('Aucun abonné. Fin.');
    return;
  }

  const allInvalides = [];

  // ====== 0. TOMBOLA (si applicable) ======
  const tombolaEvent = getTombolaEvent();
  if (tombolaEvent) {
    const msg = MSG_TOMBOLA[tombolaEvent];
    console.log(`\n🎰 Tombola event: ${tombolaEvent}`);
    const r = await envoyerBatch(
      tokens,
      { title: msg.titre, body: msg.body },
      {
        notification: {
          title: msg.titre, body: msg.body,
          icon:  'https://klikoo.ma/icon-192x192.png',
          badge: 'https://klikoo.ma/icon-96x96.png',
          image: 'https://klikoo.ma/icon-512x512.png',
          requireInteraction: true,
          vibrate: [300, 100, 300, 100, 300],
          actions: [{ action: 'open', title: msg.action }, { action: 'close', title: 'Plus tard' }]
        },
        fcmOptions: { link: 'https://klikoo.ma/tombola.html' }
      },
      `🎰 Tombola (${tombolaEvent})`
    );
    allInvalides.push(...r.invalides);
  }

  // ====== 1. ANNIVERSAIRES ======
  const anniversaires = getAnniversairesAujourdhui(tokens);
  if (anniversaires.length) {
    console.log(`\n🎂 ${anniversaires.length} anniversaire(s) aujourd'hui`);
    for (const client of anniversaires) {
      const tmpl  = MSG_ANNIVERSAIRE[Math.floor(Math.random() * MSG_ANNIVERSAIRE.length)];
      const titre = tmpl.titre.replace('{prenom}', client.prenom || 'cher client');
      const body  = tmpl.body.replace('{prenom}', client.prenom || 'cher client');
      try {
        await admin.messaging().send({
          token: client.fcmToken,
          notification: { title: titre, body },
          webpush: {
            notification: {
              title: titre, body,
              icon:  'https://klikoo.ma/icon-192x192.png',
              badge: 'https://klikoo.ma/icon-96x96.png',
              requireInteraction: true,
              vibrate: [300, 100, 300, 100, 300],
              actions: [{ action: 'open', title: '🎁 Voir mon cadeau' }]
            },
            fcmOptions: { link: 'https://klikoo.ma/#products' }
          }
        });
        console.log(`🎂 Anniversaire → ${client.prenom || client.email}`);
      } catch (err) {
        console.warn(`⚠️  Anniversaire échoué (${client.email}):`, err.message);
      }
    }
  }

  // ====== 2. FÊTE OU PRODUIT DU JOUR ======
  const fete = getFeteAujourdhui();

  let notification, webpushOpts, logLabel;

  if (fete) {
    // === FÊTE ISLAMIQUE / NATIONALE ===
    console.log(`\n🎊 Fête aujourd'hui: ${fete.nom}`);
    notification = { title: fete.titre, body: fete.body };
    webpushOpts  = {
      notification: {
        title: fete.titre, body: fete.body,
        icon:  'https://klikoo.ma/icon-192x192.png',
        badge: 'https://klikoo.ma/icon-96x96.png',
        image: 'https://klikoo.ma/icon-512x512.png',
        requireInteraction: true,
        vibrate: [300, 100, 300, 100, 300],
        actions: [{ action: 'open', title: fete.action || '🎊 Voir les offres' }, { action: 'close', title: 'Fermer' }]
      },
      fcmOptions: { link: fete.url }
    };
    logLabel = `🎊 Fête (${fete.nom})`;

  } else {
    // === PRODUIT DU JOUR ===
    const today     = new Date();
    const dayOfYear = Math.floor((today - new Date(today.getFullYear(), 0, 0)) / 86400000);
    const produit   = PRODUITS[dayOfYear % PRODUITS.length];
    const titre     = TITRES_PRODUIT[Math.floor(Math.random() * TITRES_PRODUIT.length)];
    const body      = `${produit.nom} — ${produit.prix} (au lieu de ${produit.ancienPrix})`;

    console.log(`\n📦 Produit du jour: ${produit.nom} → ${produit.prix}`);
    notification = { title: titre, body, image: produit.image };
    webpushOpts  = {
      notification: {
        title: titre, body,
        icon:  'https://klikoo.ma/icon-192x192.png',
        badge: 'https://klikoo.ma/icon-96x96.png',
        image: produit.image,
        requireInteraction: false,
        vibrate: [200, 100, 200],
        actions: [{ action: 'open', title: '🛍️ Voir le produit' }, { action: 'close', title: 'Plus tard' }]
      },
      fcmOptions: { link: produit.url }
    };
    logLabel = `📦 Produit (${produit.nom})`;
  }

  console.log(`📤 Envoi à ${tokens.length} abonnés...`);
  const r = await envoyerBatch(tokens, notification, webpushOpts, logLabel);
  allInvalides.push(...r.invalides);

  // ====== Nettoyer tokens invalides ======
  supprimerTokensInvalides(tokens, [...new Set(allInvalides)]);

  console.log(`\n✅ Terminé — ${new Date().toLocaleString('fr-MA', {timeZone:'Africa/Casablanca'})}\n`);
}

main().catch(err => {
  console.error('💥 Erreur fatale:', err.message);
  process.exit(1);
});
