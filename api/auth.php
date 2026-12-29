<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
send_cors_headers();

$pdo = get_pdo();
$action = $_GET['action'] ?? '';
$body = json_input();

if ($action === 'register' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim((string)($body['name'] ?? ''));
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
        json_response(['ok' => false, 'error' => 'Nama, email valid, dan password minimal 6 karakter wajib diisi'], 422);
    }

    $exists = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $exists->execute([$email]);
    if ($exists->fetch()) {
        json_response(['ok' => false, 'error' => 'Email sudah terdaftar'], 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    $stmt->execute([$name, $email, $hash, 'user']);
    $userId = (int)$pdo->lastInsertId();

    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO api_tokens (user_id, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))')
        ->execute([$userId, $token]);

    json_response([
        'ok' => true,
        'token' => $token,
        'user' => ['id' => $userId, 'name' => $name, 'email' => $email, 'role' => 'user'],
    ], 201);
}

if ($action === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = strtolower(trim((string)($body['email'] ?? '')));
    $password = (string)($body['password'] ?? '');

    $stmt = $pdo->prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_response(['ok' => false, 'error' => 'Email atau password salah'], 401);
    }

    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO api_tokens (user_id, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))')
        ->execute([(int)$user['id'], $token]);

    json_response([
        'ok' => true,
        'token' => $token,
        'user' => [
            'id' => (int)$user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role'],
        ],
    ]);
}

if ($action === 'logout' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $token = bearer_token();
    if ($token) {
        $pdo->prepare('DELETE FROM api_tokens WHERE token = ?')->execute([$token]);
    }
    json_response(['ok' => true]);
}

if ($action === 'me' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_auth($pdo);
    json_response(['ok' => true, 'user' => $user]);
}

json_response(['ok' => false, 'error' => 'Endpoint tidak ditemukan'], 404);
