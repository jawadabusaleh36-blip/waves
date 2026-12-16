<?php
declare(strict_types=1);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_PIXELS = 120_000_000;
const FILE_PATTERN = '/\A[0-9a-f-]{36}\.(webp|png|jpg)\z/';
// Match the dashboard's upload-path.ts allowlist.
const UPLOAD_FOLDERS = ['hero', 'about', 'who-we-are', 'experience', 'service-cards', 'service-gallery', 'works'];
const FORMATS = [
    'image/jpeg' => 'JPEG', 'image/png' => 'PNG', 'image/webp' => 'WEBP',
    'image/avif' => 'AVIF', 'image/gif' => 'GIF',
];

function respond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR);
    exit;
}

function base64Url(string $bytes): string {
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

function claims(string $secret): array {
    $token = $_SERVER['HTTP_X_WAVES_TOKEN'] ?? '';
    if (!preg_match('/\A([A-Za-z0-9_-]{1,2048})\.([A-Za-z0-9_-]{43})\z/', $token, $parts)
        || !hash_equals(base64Url(hash_hmac('sha256', $parts[1], $secret, true)), $parts[2])) {
        respond(401, ['error' => 'Invalid media authorization.']);
    }
    $data = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true);
    $maxAge = ($data['scope'] ?? '') === 'upload' && ($data['kind'] ?? '') === 'video' ? 630 : 150;
    if (!is_array($data) || !is_int($data['exp'] ?? null)
        || $data['exp'] <= time() || $data['exp'] > time() + $maxAge) {
        respond(401, ['error' => 'Media authorization has expired.']);
    }
    return $data;
}

function validMediaFile(string $folder, string $name): bool {
    return preg_match(FILE_PATTERN, $name) === 1
        || ($folder === 'works' && preg_match('/\A[0-9a-f-]{36}\.mp4\z/', $name) === 1);
}

function listUploads(string $root): array {
    $files = [];
    foreach (['', ...UPLOAD_FOLDERS] as $folder) {
        $directory = $folder === '' ? $root : $root . '/' . $folder;
        if (is_link($directory) || !is_dir($directory)) continue;

        foreach (new DirectoryIterator($directory) as $entry) {
            if (!$entry->isLink() && $entry->isFile() && validMediaFile($folder, $entry->getFilename())) {
                $name = $entry->getFilename();
                $files[] = [
                    'fileName' => $folder === '' ? $name : $folder . '/' . $name,
                    'size' => $entry->getSize(),
                    'modified' => $entry->getMTime(),
                ];
            }
        }
    }
    return $files;
}

function deleteUpload(string $root, string $relativePath): never {
    $parts = explode('/', $relativePath);
    $name = array_pop($parts);
    if (!validMediaFile($parts[0] ?? '', $name)
        || (count($parts) !== 0 && (count($parts) !== 1 || !in_array($parts[0], UPLOAD_FOLDERS, true)))) {
        respond(403, ['error' => 'Invalid media file.']);
    }
    $directory = $parts === [] ? $root : $root . '/' . $parts[0];
    $file = $directory . '/' . $name;
    if (is_link($directory) || is_link($file)) respond(403, ['error' => 'Invalid media file.']);
    if (is_file($file) && (filemtime($file) > time() - 86400 || !unlink($file))) {
        respond(409, ['error' => 'The media file could not be deleted.']);
    }
    respond(200, ['ok' => true]);
}

function uploadedFile(int $limit, string $tooLarge): string {
    $file = $_FILES['file'] ?? [];
    if (($file['error'] ?? null) === UPLOAD_ERR_INI_SIZE || ($file['size'] ?? 0) > $limit
        || (empty($file) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > $limit)) {
        respond(413, ['error' => $tooLarge]);
    }
    if (($file['error'] ?? null) !== UPLOAD_ERR_OK || !is_string($file['tmp_name'] ?? null)
        || !is_uploaded_file($file['tmp_name'])) {
        respond(400, ['error' => 'No complete image was received.']);
    }

    return $file['tmp_name'];
}

function uploadVideo(string $root, string $id): never {
    $path = uploadedFile(MAX_VIDEO_BYTES, 'That video is larger than 50 MB.');
    $header = file_get_contents($path, false, null, 0, 16);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($path);
    if ($mime !== 'video/mp4' || $header === false || strlen($header) < 16 || substr($header, 4, 4) !== 'ftyp') {
        respond(415, ['error' => 'Please upload an MP4 video.']);
    }
    $src = storeUpload($root, 'works', $id . '.mp4', fn(string $temporary) => move_uploaded_file($path, $temporary));
    respond(201, ['src' => $src]);
}

function uploadImage(string $root, string $id, string $folder): never {
    $path = uploadedFile(MAX_IMAGE_BYTES, 'That image is larger than 15 MB.');
    $format = FORMATS[(new finfo(FILEINFO_MIME_TYPE))->file($path)] ?? null;
    if ($format === null) {
        respond(415, ['error' => 'Please upload a JPG, PNG, WebP, AVIF or GIF image.']);
    }
    if (!class_exists(Imagick::class) || !method_exists(Imagick::class, 'autoOrient')
        || !Imagick::queryFormats($format) || !Imagick::queryFormats('WEBP')) {
        respond(503, ['error' => 'The media server does not support this image format.']);
    }

    $image = new Imagick();
    $source = $format . ':' . $path . '[0]';
    try {
        $image->pingImage($source);
        if ($image->getImageWidth() * $image->getImageHeight() > MAX_PIXELS) {
            respond(422, ['error' => 'That image exceeds the 120 megapixel limit.']);
        }
        $image->clear();
        $image->readImage($source);
        $image->autoOrient();
        $image->transformImageColorspace(Imagick::COLORSPACE_SRGB);
        $image->stripImage();
        if (max($image->getImageWidth(), $image->getImageHeight()) > 2400) {
            $image->thumbnailImage(2400, 2400, true);
        }
        $image->setImageFormat('WEBP');
        $image->setImageCompressionQuality(82);
        $bytes = $image->getImageBlob();
        if ($bytes === '') throw new RuntimeException('Empty image');
        $width = $image->getImageWidth();
        $height = $image->getImageHeight();
        $image->thumbnailImage(min($width, 16), min($height, 16), true);
        $image->setImageCompressionQuality(40);
        $blur = 'data:image/webp;base64,' . base64_encode($image->getImageBlob());
    } catch (Throwable) {
        respond(422, ['error' => 'That file could not be processed as an image.']);
    }

    $src = storeUpload($root, $folder, $id . '.webp', fn(string $temporary) => file_put_contents($temporary, $bytes) === strlen($bytes));
    respond(201, ['src' => $src, 'width' => $width, 'height' => $height, 'blurDataURL' => $blur]);
}

function storeUpload(string $root, string $folder, string $name, callable $write): string {
    $directory = $folder === '' ? $root : $root . '/' . $folder;
    if (is_link($directory) || (!is_dir($directory) && !@mkdir($directory, 0755) && !is_dir($directory))) {
        respond(503, ['error' => 'The upload folder is unavailable.']);
    }
    $temporary = $directory . '/.wave-' . bin2hex(random_bytes(16)) . '.tmp';
    $destination = $directory . '/' . $name;
    try {
        // Publish only a complete file. An upload grant can create only its own filename.
        $stored = $write($temporary)
            && chmod($temporary, 0644) && @link($temporary, $destination);
    } finally {
        if (is_file($temporary)) unlink($temporary);
    }
    if (!$stored) {
        respond(is_file($destination) ? 409 : 503, ['error' => 'Unable to store this upload. Request a new upload and retry.']);
    }
    return '/uploads/' . ($folder === '' ? '' : $folder . '/') . $name;
}

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Vary: Origin');

try {
    $config = require dirname(__DIR__) . '/waves-media-config.php';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        if (!in_array($origin, $config['allowed_origins'], true)) respond(403, ['error' => 'Origin is not allowed.']);
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Methods: POST, OPTIONS');
        header('Access-Control-Allow-Headers: X-Waves-Token, Content-Type');
    }

    $method = $_SERVER['REQUEST_METHOD'];
    if ($method === 'OPTIONS' && $origin !== '') {
        http_response_code(204);
        exit;
    }
    if ($method !== 'POST') respond(405, ['error' => 'Use POST.']);
    if (!preg_match('/\A[0-9a-f]{64}\z/', $config['secret'] ?? '')) {
        respond(503, ['error' => 'The media server is not configured.']);
    }
    $grant = claims($config['secret']);
    $directory = __DIR__ . '/uploads';
    if (!is_dir($directory) || is_link($directory)) respond(503, ['error' => 'The media directory is unavailable.']);
    if ($grant['scope'] === 'upload' && $origin !== '' && $grant['origin'] === $origin
        && preg_match('/\A[0-9a-f-]{36}\z/', $grant['id'])) {
        // Older dashboard versions issue an upload grant without a folder.
        $folder = $grant['folder'] ?? '';
        if ($folder !== '' && !in_array($folder, UPLOAD_FOLDERS, true)) {
            respond(400, ['error' => 'Unknown upload folder.']);
        }
        $kind = $grant['kind'] ?? 'image';
        if ($kind === 'video' && $folder === 'works') uploadVideo($directory, $grant['id']);
        if ($kind !== 'image') respond(400, ['error' => 'Video uploads are only available for Works.']);
        uploadImage($directory, $grant['id'], $folder);
    }
    if ($origin === '' && $grant['origin'] === '') {
        if ($grant['scope'] === 'list') respond(200, ['files' => listUploads($directory)]);
        if ($grant['scope'] === 'delete') deleteUpload($directory, $grant['file']);
    }
    respond(403, ['error' => 'This authorization does not permit the requested operation.']);
} catch (Throwable) {
    respond(503, ['error' => 'The media service is temporarily unavailable.']);
}
