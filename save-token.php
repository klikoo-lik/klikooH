<?php
// ================================================
// KLIKOO Store — Sauvegarde tokens FCM
// ================================================
// Ce fichier reçoit les tokens des visiteurs qui
// activent les notifications push sur klikoo.ma
// ================================================

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: https://klikoo.ma');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Répondre aux preflight OPTIONS
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['error' => 'Méthode non autorisée']);
  exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$token = isset($input['token']) ? trim($input['token']) : '';
$page  = isset($input['page'])  ? substr(trim($input['page']), 0, 100) : '/';

if (empty($token) || strlen($token) < 20) {
  http_response_code(400);
  echo json_encode(['error' => 'Token invalide']);
  exit;
}

// Fichier tokens — à placer idéalement hors public_html
$tokensFile = __DIR__ . '/tokens.json';
$logFile    = __DIR__ . '/tokens-log.json';

// -------- Charger tokens existants --------
$tokens = [];
if (file_exists($tokensFile)) {
  $content = file_get_contents($tokensFile);
  $tokens  = json_decode($content, true) ?: [];
}

// -------- Ajouter si nouveau --------
$isNew = !in_array($token, $tokens);
if ($isNew) {
  $tokens[] = $token;
  file_put_contents($tokensFile, json_encode(array_values($tokens), JSON_PRETTY_PRINT), LOCK_EX);

  // Log enrichi pour stats
  $log = [];
  if (file_exists($logFile)) {
    $log = json_decode(file_get_contents($logFile), true) ?: [];
  }
  $log[] = [
    'ts'    => date('Y-m-d H:i:s'),
    'page'  => $page,
    'token' => substr($token, 0, 20) . '...' // Tronqué pour la sécurité
  ];
  // Garder seulement les 500 derniers logs
  if (count($log) > 500) $log = array_slice($log, -500);
  file_put_contents($logFile, json_encode($log, JSON_PRETTY_PRINT), LOCK_EX);
}

echo json_encode([
  'success' => true,
  'new'     => $isNew,
  'message' => $isNew ? 'Abonné avec succès !' : 'Déjà abonné',
  'total'   => count($tokens)
]);
?>
