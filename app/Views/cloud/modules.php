<?php
declare(strict_types=1);

// CloudRouter has already authorized the page. Load only its HTML fragments.
// The standalone build and DOM fixtures render all fragments via PHP CLI.
$allViews = PHP_SAPI === 'cli' && !isset($cloudPage);
$for = static fn(string ...$pages): bool => $allViews || in_array($cloudPage ?? '', $pages, true);

$staffViews = $allViews || in_array($cloudUser['role'] ?? '', ['expert', 'system_admin'], true);

require __DIR__ . '/shared.php';
require __DIR__ . '/user-management.php';
require __DIR__ . '/report-management.php';
require __DIR__ . '/scientific-validation.php';
require __DIR__ . '/monitoring.php';
require __DIR__ . '/analytics.php';
require __DIR__ . '/recognition.php';
require __DIR__ . '/audit-logs.php';
