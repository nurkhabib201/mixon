<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
send_cors_headers();

$pdo = get_pdo();
$user = require_auth($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uploadRoot = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads';

const MAX_UPLOAD_BYTES = 104857600; // 100 MB
const ALLOWED_EXTS = [
    'audio' => ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac', 'opus', 'webm'],
    'image' => ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    'video' => ['mp4', 'webm', 'mov', 'm4v'],
];

if ($method === 'GET') {
    $downloadId = isset($_GET['download']) ? (int)$_GET['download'] : 0;
    if ($downloadId > 0) {
        $stmt = $pdo->prepare('SELECT id, user_id, kind, original_name, stored_name, mime_type, size_bytes FROM media_files WHERE id = ? LIMIT 1');
        $stmt->execute([$downloadId]);
        $file = $stmt->fetch();

        if (!$file || ((int)$file['user_id'] !== (int)$user['id'] && $user['role'] !== 'admin')) {
            json_response(['ok' => false, 'error' => 'File tidak ditemukan'], 404);
        }

        $path = $uploadRoot . DIRECTORY_SEPARATOR . (int)$file['user_id'] . DIRECTORY_SEPARATOR . $file['stored_name'];
        if (!is_file($path)) {
            json_response(['ok' => false, 'error' => 'File fisik tidak ditemukan di server'], 404);
        }

        header('Content-Type: ' . $file['mime_type']);
        header('Content-Length: ' . filesize($path));
        header('Content-Disposition: inline; filename="' . str_replace('"', '', $file['original_name']) . '"');
        readfile($path);
        exit;
    }

    $kind = $_GET['kind'] ?? '';
    if (in_array($kind, ['audio', 'image', 'video'], true)) {
        $stmt = $pdo->prepare('SELECT id, kind, original_name, mime_type, size_bytes, created_at FROM media_files WHERE user_id = ? AND kind = ? ORDER BY id DESC LIMIT 100');
        $stmt->execute([(int)$user['id'], $kind]);
    } else {
        $stmt = $pdo->prepare('SELECT id, kind, original_name, mime_type, size_bytes, created_at FROM media_files WHERE user_id = ? ORDER BY id DESC LIMIT 100');
        $stmt->execute([(int)$user['id']]);
    }

    json_response(['ok' => true, 'files' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    if (empty($_FILES['file']) || !is_array($_FILES['file'])) {
        json_response(['ok' => false, 'error' => 'File wajib dikirim'], 422);
    }

    $f = $_FILES['file'];
    if (($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_response(['ok' => false, 'error' => 'Upload gagal (kode ' . (int)($f['error'] ?? -1) . ')'], 422);
    }

    $size = (int)($f['size'] ?? 0);
    if ($size <= 0 || $size > MAX_UPLOAD_BYTES) {
        json_response(['ok' => false, 'error' => 'Ukuran file harus antara 1 byte - 100 MB'], 422);
    }

    $origName = basename((string)($f['name'] ?? 'file'));
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $kind = (string)($_POST['kind'] ?? '');

    if (!in_array($kind, ['audio', 'image', 'video'], true)) {
        foreach (ALLOWED_EXTS as $k => $exts) {
            if (in_array($ext, $exts, true)) {
                $kind = $k;
                break;
            }
        }
    }

    if (!in_array($kind, ['audio', 'image', 'video'], true) || !in_array($ext, ALLOWED_EXTS[$kind], true)) {
        json_response(['ok' => false, 'error' => 'Format file tidak didukung untuk library'], 422);
    }

    $userDir = $uploadRoot . DIRECTORY_SEPARATOR . (int)$user['id'];
    if (!is_dir($userDir) && !mkdir($userDir, 0755, true) && !is_dir($userDir)) {
        json_response(['ok' => false, 'error' => 'Gagal membuat folder penyimpanan'], 500);
    }

    $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
    $destPath = $userDir . DIRECTORY_SEPARATOR . $storedName;

    if (!move_uploaded_file((string)$f['tmp_name'], $destPath)) {
        json_response(['ok' => false, 'error' => 'Gagal menyimpan file di server'], 500);
    }

    $mime = 'application/octet-stream';
    if (function_exists('finfo_open')) {
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        if ($finfo) {
            $detected = finfo_file($finfo, $destPath);
            if (is_string($detected) && $detected !== '') {
                $mime = $detected;
            }
            finfo_close($finfo);
        }
    }

    $stmt = $pdo->prepare('INSERT INTO media_files (user_id, kind, original_name, stored_name, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([(int)$user['id'], $kind, $origName, $storedName, $mime, $size]);

    json_response([
        'ok' => true,
        'file' => [
            'id' => (int)$pdo->lastInsertId(),
            'kind' => $kind,
            'original_name' => $origName,
            'mime_type' => $mime,
            'size_bytes' => $size,
        ],
    ], 201);
}

if ($method === 'DELETE') {
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if ($id <= 0) {
        json_response(['ok' => false, 'error' => 'ID file diperlukan'], 422);
    }

    $stmt = $pdo->prepare('SELECT id, user_id, stored_name FROM media_files WHERE id = ? AND user_id = ? LIMIT 1');
    $stmt->execute([$id, (int)$user['id']]);
    $file = $stmt->fetch();

    if (!$file) {
        json_response(['ok' => false, 'error' => 'File tidak ditemukan'], 404);
    }

    $path = $uploadRoot . DIRECTORY_SEPARATOR . (int)$file['user_id'] . DIRECTORY_SEPARATOR . $file['stored_name'];
    if (is_file($path)) {
        @unlink($path);
    }

    $pdo->prepare('DELETE FROM media_files WHERE id = ? AND user_id = ?')->execute([$id, (int)$user['id']]);
    json_response(['ok' => true, 'deleted' => true]);
}

json_response(['ok' => false, 'error' => 'Method tidak didukung'], 405);
