// ================================================
// KLIKOO Store — Tombola 10h Sbah
// ================================================
// Cron: 0 9 * * * node send-tombola-matin.js
// (9h UTC = 10h Maroc UTC+1)
//
// S'exécute chaque jour mais envoie seulement:
//  • 1er du mois     → Tombola ouverte !
//  • Avant-dernier   → Dernière chance demain
//  • Dernier jour    → Tirage ce soir !
// ================================================

const admin = require('firebase-admin');
const fs    = require('fs');
const path  = require('path');

if (!admin.apps.length) {
  let credential;
  if (process.env.FIREBASE_KEY) {
    credential = admin.credential.cert(JSON.parse(process.env.FIREBASE_KEY));
  } else {
    credential = admin.credential.cert(require('./serviceAccountKey.json'));
  }
  admin.initializeApp({ credential });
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

const MESSAGES = {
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

async function main() {
  const event = getTombolaEvent();
  if (!event) {
    console.log(`📅 ${new Date().toLocaleDateString('fr-MA')} — Pas d'événement tombola aujourd'hui.`);
    return;
  }

  const tokensFile = path.join(__dirname, 'tokens.json');
  if (!fs.existsSync(tokensFile)) { console.log('tokens.json introuvable'); return; }

  let tokens = [];
  try { tokens = JSON.parse(fs.readFileSync(tokensFile, 'utf8')); }
  catch(e) { console.log('Erreur lecture tokens.json'); return; }

  if (!tokens.length) { console.log('Aucun abonné.'); return; }

  const msg = MESSAGES[event];
  console.log(`\n🎰 Tombola (${event}) → ${tokens.length} abonnés — ${new Date().toLocaleString('fr-MA', {timeZone:'Africa/Casablanca'})}`);

  const batchSize = 500;
  let success = 0, failed = 0;
  const invalides = [];

  for (let i = 0; i < tokens.length; i += batchSize) {
    const batch = tokens.slice(i, i + batchSize);
    try {
      const res = await admin.messaging().sendEachForMulticast({
        tokens: batch,
        notification: { title: msg.titre, body: msg.body },
        webpush: {
          notification: {
            title: msg.titre, body: msg.body,
            icon:  'https://klikoo.ma/icon-192x192.png',
            badge: 'https://klikoo.ma/icon-96x96.png',
            image: 'https://klikoo.ma/icon-512x512.png',
            requireInteraction: true,
            vibrate: [300, 100, 300, 100, 300],
            actions: [
              { action: 'open',  title: msg.action },
              { action: 'close', title: 'Plus tard' }
            ]
          },
          fcmOptions: { link: 'https://klikoo.ma/tombola.html' }
        }
      });
      success += res.successCount;
      failed  += res.failureCount;
      res.responses.forEach((r, idx) => {
        if (!r.success && r.error?.code === 'messaging/registration-token-not-registered') {
          invalides.push(batch[idx]);
        }
      });
    } catch (err) {
      console.error('Erreur batch:', err.message);
    }
  }

  // Supprimer tokens invalides
  if (invalides.length) {
    const cleaned = tokens.filter(t => !invalides.includes(t));
    fs.writeFileSync(tokensFile, JSON.stringify(cleaned, null, 2));
    console.log(`🧹 ${invalides.length} tokens invalides supprimés`);
  }

  console.log(`✅ Succès: ${success} | ❌ Échecs: ${failed}`);
  console.log(`📅 Terminé — ${new Date().toLocaleString('fr-MA', {timeZone:'Africa/Casablanca'})}\n`);
}

main().catch(err => { console.error('💥 Erreur:', err.message); process.exit(1); });
