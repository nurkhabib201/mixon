<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
send_cors_headers();

$pdo = get_pdo();
$user = require_auth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if ($id > 0) {
        $stmt = $pdo->prepare('SELECT id, title, mode, payload_json, created_at, updated_at FROM projects WHERE id = ? AND user_id = ? LIMIT 1');
        $stmt->execute([$id, (int)$user['id']]);
        $project = $stmt->fetch();
        if (!$project) {
            json_response(['ok' => false, 'error' => 'Proyek tidak ditemukan'], 404);
        }
        json_response(['ok' => true, 'project' => $project]);
    }

    $stmt = $pdo->prepare('SELECT id, title, mode, created_at, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC');
    $stmt->execute([(int)$user['id']]);
    json_response(['ok' => true, 'projects' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $body = json_input();
    $id = isset($body['id']) ? (int)$body['id'] : 0;
    $title = trim((string)($body['title'] ?? 'Proyek Tanpa Judul'));
    $mode = in_array(($body['mode'] ?? 'musik'), ['musik', 'gambar', 'video'], true) ? $body['mode'] : 'musik';
    $payload = is_string($body['payload_json'] ?? null)
        ? $body['payload_json']
        : json_encode($body['payload'] ?? [], JSON_UNESCAPED_UNICODE);

    if ($id > 0) {
        $stmt = $pdo->prepare('UPDATE projects SET title = ?, mode = ?, payload_json = ? WHERE id = ? AND user_id = ?');
        $stmt->execute([$title, $mode, $payload, $id, (int)$user['id']]);
        json_response(['ok' => true, 'id' => $id, 'updated' => true]);
    }

    $stmt = $pdo->prepare('INSERT INTO projects (user_id, title, mode, payload_json) VALUES (?, ?, ?, ?)');
    $stmt->execute([(int)$user['id'], $title, $mode, $payload]);
    json_response(['ok' => true, 'id' => (int)$pdo->lastInsertId(), 'created' => true], 201);
}

if ($method === 'DELETE') {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if ($id <= 0) {
        json_response(['ok' => false, 'error' => 'ID proyek diperlukan'], 422);
    }
    $stmt = $pdo->prepare('DELETE FROM projects WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, (int)$user['id']]);
    json_response(['ok' => true, 'deleted' => $stmt->rowCount() > 0]);
}

json_response(['ok' => false, 'error' => 'Method tidak didukung'], 405);
