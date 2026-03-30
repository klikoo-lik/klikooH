// ================================================
// KLIKOO Store — Push Notifications (Frontend)
// ================================================
// ✅ Remplacer les 2 valeurs ci-dessous par ta config Firebase
// ================================================

const FIREBASE_CONFIG = {
  apiKey:            "REMPLACER_API_KEY",
  authDomain:        "REMPLACER.firebaseapp.com",
  projectId:         "REMPLACER_PROJECT_ID",
  storageBucket:     "REMPLACER.appspot.com",
  messagingSenderId: "REMPLACER_SENDER_ID",
  appId:             "REMPLACER_APP_ID"
};

// Clé VAPID depuis Firebase Console → Paramètres → Cloud Messaging → Certificats push Web
const VAPID_KEY = "REMPLACER_VAPID_KEY";

// ================================================
let messaging = null;

async function initNotifications() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
  if (Notification.permission === 'denied') return;
  await loadFirebase();
  if (!window.firebase) return;
  if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
  messaging = firebase.messaging();

  // Délai de 4 secondes avant d'afficher le bouton (laisser le site charger)
  setTimeout(() => showNotifButton(), 4000);
}

function loadFirebase() {
  return new Promise(resolve => {
    if (window.firebase) return resolve();
    let loaded = 0;
    const scripts = [
      'https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js',
      'https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js'
    ];
    scripts.forEach(src => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => { if (++loaded === scripts.length) resolve(); };
      s.onerror = () => resolve(); // ne pas bloquer si Firebase échoue
      document.head.appendChild(s);
    });
  });
}

function showNotifButton() {
  if (localStorage.getItem('klikoo_notif') === 'granted') return;
  if (Notification.permission === 'granted') {
    // Déjà accordé mais pas dans localStorage → redemander le token
    requestPermission();
    return;
  }

  const btn = document.createElement('div');
  btn.id = 'klikoo-notif-banner';
  btn.innerHTML = `
    <style>
      #klikoo-notif-banner { position:fixed; bottom:85px; right:14px; z-index:99998; }
      .kn-box {
        background:linear-gradient(135deg,#ff8716,#e06500);
        color:#fff; border-radius:18px;
        padding:14px 18px; cursor:pointer;
        box-shadow:0 8px 32px rgba(255,135,22,.45);
        font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
        font-size:14px; display:flex; align-items:center; gap:12px;
        max-width:290px; min-width:220px;
        animation:knSlide .4s cubic-bezier(.175,.885,.32,1.275);
        border:1px solid rgba(255,255,255,.2);
      }
      @keyframes knSlide{from{transform:translateX(120%);opacity:0}to{transform:translateX(0);opacity:1}}
      .kn-icon{font-size:24px;flex-shrink:0;animation:knRing 1s ease .6s 2}
      @keyframes knRing{0%,100%{transform:rotate(0)}25%{transform:rotate(-15deg)}75%{transform:rotate(15deg)}}
      .kn-text div:first-child{font-weight:800;font-size:14px;margin-bottom:2px}
      .kn-text div:last-child{font-size:11px;opacity:.85}
      .kn-close{margin-left:auto;width:22px;height:22px;border-radius:50%;background:rgba(0,0,0,.2);display:flex;align-items:center;justify-content:center;font-size:13px;flex-shrink:0;transition:.2s}
      .kn-close:hover{background:rgba(0,0,0,.4)}
    </style>
    <div class="kn-box">
      <div class="kn-icon">🔔</div>
      <div class="kn-text">
        <div>Activer les notifications</div>
        <div>Offres KLIKOO chaque jour à 16h !</div>
      </div>
      <div class="kn-close" id="kn-close-btn">✕</div>
    </div>
  `;

  document.body.appendChild(btn);

  btn.querySelector('#kn-close-btn').addEventListener('click', e => {
    e.stopPropagation();
    btn.remove();
    localStorage.setItem('klikoo_notif', 'dismissed');
    // Réafficher dans 3 jours
    localStorage.setItem('klikoo_notif_retry', Date.now() + 3 * 86400000);
  });

  btn.querySelector('.kn-box').addEventListener('click', async () => {
    btn.remove();
    await requestPermission();
  });
}

async function requestPermission() {
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return;

    if (!messaging) {
      await loadFirebase();
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      messaging = firebase.messaging();
    }

    const token = await messaging.getToken({ vapidKey: VAPID_KEY });
    if (token) {
      localStorage.setItem('klikoo_notif', 'granted');
      localStorage.setItem('klikoo_fcm_token', token);
      await saveTokenToServer(token);
      showKlikooToast('🔔 Notifications activées ! Vous recevrez nos offres chaque jour à 16h.');
    }
  } catch (err) {
    console.warn('[KLIKOO Notif] Erreur:', err.message);
  }
}

async function saveTokenToServer(token) {
  try {
    const res = await fetch('/save-token.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, ts: Date.now(), page: location.pathname })
    });
    const data = await res.json();
    console.log('[KLIKOO Notif] Token sauvegardé:', data.total, 'abonnés total');
  } catch (e) {
    // Fallback : token stocké en localStorage seulement
    console.warn('[KLIKOO Notif] save-token.php inaccessible, token en localStorage seulement');
  }
}

function showKlikooToast(msg, color) {
  const t = document.createElement('div');
  t.style.cssText = `
    position:fixed; bottom:20px; left:50%; transform:translateX(-50%);
    background:#1a1a22; color:#fff; padding:13px 22px; border-radius:14px;
    z-index:99999; font-size:14px; font-family:inherit;
    box-shadow:0 6px 28px rgba(0,0,0,.4);
    border-left:4px solid ${color||'#ff8716'};
    max-width:88vw; text-align:center; font-weight:600;
    animation:knSlide .3s ease;
  `;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity='0'; t.style.transition='.4s'; setTimeout(()=>t.remove(),400); }, 3800);
}

// Lancer au chargement de la page
window.addEventListener('load', () => {
  // Vérifier si l'utilisateur avait dismissed et délai écoulé
  const retry = localStorage.getItem('klikoo_notif_retry');
  if (retry && Date.now() < parseInt(retry)) return;
  initNotifications();
});
