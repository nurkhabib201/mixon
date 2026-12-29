<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
send_cors_headers();

try {
    $pdo = get_pdo();
    $pdo->query('SELECT 1');
    json_response([
        'ok' => true,
        'service' => 'Mixon API',
        'db' => 'connected',
        'time' => date(DATE_ATOM),
    ]);
} catch (Throwable $e) {
    json_response([
        'ok' => false,
        'service' => 'Mixon API',
        'error' => $e->getMessage(),
    ], 500);
}
