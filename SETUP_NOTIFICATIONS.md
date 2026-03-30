# 🔔 KLIKOO — Setup Notifications en 15 minutes

## ÉTAPE 1 — Créer projet Firebase (5 min)
1. Aller sur: https://console.firebase.google.com
2. "Ajouter un projet" → Nom: klikoo-store
3. Désactiver Analytics → Créer

## ÉTAPE 2 — Config Web App (3 min)
1. Cliquer icône </> (Web)
2. Nom: klikoo-web → Enregistrer
3. **Copier la firebaseConfig** affichée
4. Coller dans: `notifications.js` ET `sw.js`
   (Remplacer les valeurs REMPLACER_*)

## ÉTAPE 3 — Clé VAPID (2 min)
1. ⚙️ Paramètres → "Cloud Messaging"
2. "Certificats push Web" → "Générer une paire de clés"
3. Copier la Clé publique
4. Coller dans `notifications.js` → variable VAPID_KEY

## ÉTAPE 4 — Clé Service Account (2 min)
1. ⚙️ Paramètres → "Comptes de service"
2. "Générer une nouvelle clé privée" → télécharger JSON
3. Renommer en `serviceAccountKey.json`
4. Mettre dans le même dossier que send-notifications.js
   ⚠️ NE JAMAIS uploader ce fichier sur GitHub public !

## ÉTAPE 5 — Uploader sur klikoo.ma
Uploader ces fichiers sur ton serveur:
- notifications.js
- sw.js
- save-token.php
- index.html (et autres .html)

## ÉTAPE 6 — GitHub Actions (automatique)
1. Créer repo GitHub → uploader tous les fichiers
2. Settings → Secrets → New secret:
   - Nom: FIREBASE_SERVICE_KEY
   - Valeur: coller le contenu de serviceAccountKey.json
3. Le fichier .github/workflows/daily-notif.yml est déjà inclus
4. GitHub enverra automatiquement:
   - Chaque jour à 16h → Produit + fêtes
   - Chaque jour à 10h → Tombola (seulement 3 jours/mois)

## RÉSULTAT
- Visiteur klikoo.ma → Popup "Activer notifications" → Accepte
- Son token sauvegardé dans tokens.json
- Chaque soir 16h → notification push sur son téléphone
- 0 DH/mois (Firebase gratuit jusqu'à 500k messages)
