<?php
declare(strict_types=1);

function orderStatuses(): array
{
    return query('SELECT id,name FROM order_statuses ORDER BY id')->fetchAll(PDO::FETCH_KEY_PAIR);
}

function orderFields(bool $admin): array
{
    $phone = preg_replace('/[\s()+.-]/', '', field('phone', 30, true));
    if (!preg_match('/^[0-9]{8,15}$/D', $phone)) fail('Masukkan nomor WhatsApp yang valid, 8–15 digit.');
    if (str_starts_with($phone, '0')) $phone = '62'.substr($phone, 1);
    if (strlen($phone) > 15) fail('Nomor WhatsApp terlalu panjang.');
    $productId = query('SELECT id FROM products WHERE name=?', [field('product', 80, true)])->fetchColumn();
    if (!$productId) fail('Pilih produk dari katalog.');
    $total = $admin ? number($_POST['total'] ?? 0, 0, 999999999999) : 0;
    $paid = $admin ? number($_POST['paid'] ?? 0, 0, 999999999999) : 0;
    if ($paid > $total) fail('Pembayaran melebihi nilai pesanan.');
    return [
        'name' => field('name', 100, true), 'phone' => $phone, 'product_id' => $productId,
        'quantity' => number($_POST['quantity'] ?? '', 1, 1000000),
        'color' => field('color', 120), 'size' => field('size', 200), 'notes' => field('notes', 3000),
        'internal_notes' => $admin ? field('internal_notes', 3000) : '',
        'status' => $admin ? number($_POST['status'] ?? 0, 0, 9) : 0,
        'total' => $total, 'paid' => $paid
    ];
}

function orderUploads(): array
{
    $files = [];
    $file = $_FILES['design'] ?? null;
    if ($file && $file['error'] !== UPLOAD_ERR_NO_FILE) {
        if ($file['error'] !== UPLOAD_ERR_OK || $file['size'] > 5*1024*1024 || !$file['size']) {
            fail('Berkas gagal diunggah. Ukuran maksimal 5 MB.');
        }
        $name = basename($file['name']);
        $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $types = ['png'=>'image/png','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','pdf'=>'application/pdf','svg'=>'image/svg+xml'];
        if (($types[$ext] ?? '') !== $mime || mb_strlen($name) > 220) fail('Gunakan berkas PNG, JPG, PDF, atau SVG yang valid.');
        $files['design'] = [$name, file_get_contents($file['tmp_name'])];
    }
    if (!empty($_POST['preview'])) {
        $raw = field('preview', 1500000);
        $prefix = 'data:image/jpeg;base64,';
        $bytes = str_starts_with($raw, $prefix) ? base64_decode(substr($raw, strlen($prefix)), true) : false;
        $info = $bytes ? @getimagesizefromstring($bytes) : false;
        if (!$info || $info[2] !== IMAGETYPE_JPEG || $info[0] !== 900 || $info[1] !== 760) {
            fail('Pratinjau tidak valid. Gunakan kembali desain dari Studio.');
        }
        $files['preview'] = ['mockup.jpg', $bytes];
    }
    return $files;
}

function saveFiles(int $id, array $files): void
{
    foreach ($files as $kind => [$name, $bytes]) {
        query('DELETE FROM order_files WHERE order_id=? AND kind=?', [$id,$kind]);
        query('INSERT INTO order_files (order_id,kind,filename,content) VALUES (?,?,?,?)', [$id,$kind,$name,$bytes]);
    }
}

function linkCustomer(array $fields): array
{
    global $db;
    // Both new and repeat orders resolve to the same customer ID inside the transaction.
    query('INSERT INTO customers (phone) VALUES (?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)', [$fields['phone']]);
    $fields['customer_id'] = (int)$db->lastInsertId();
    unset($fields['phone']);
    return $fields;
}

function recordStatus(int $id, int $status, ?array $admin): void
{
    query('INSERT INTO order_history (order_id,status,admin_id,actor) VALUES (?,?,?,?)',
        [$id,$status,$admin['id'] ?? null,$admin['name'] ?? 'Pelanggan']);
}

function createOrder(?array $admin = null): never
{
    global $db;
    $fields = orderFields($admin !== null);
    $fields['code'] = 'MER-'.strtoupper(bin2hex(random_bytes(8)));
    $files = orderUploads();
    $db->beginTransaction();
    $fields = linkCustomer($fields);
    $columns = implode(',', array_keys($fields));
    $params = implode(',', array_fill(0, count($fields), '?'));
    query("INSERT INTO orders ($columns) VALUES ($params)", array_values($fields));
    $id = (int)$db->lastInsertId();
    saveFiles($id, $files);
    recordStatus($id, $fields['status'], $admin);
    $db->commit();
    respond(['code'=>$fields['code']], 201);
}

function editOrder(array $admin): never
{
    global $db;
    $id = number($_POST['id'] ?? '');
    $version = number($_POST['version'] ?? '');
    $fields = orderFields(true);
    $files = orderUploads();
    $db->beginTransaction();
    $row = query('SELECT status FROM orders WHERE id=? AND version=? FOR UPDATE', [$id,$version])->fetch();
    if (!$row) {
        $db->rollBack();
        fail('Data sudah berubah atau dihapus. Muat ulang daftar pesanan.', 409);
    }
    $fields = linkCustomer($fields);
    $assignments = implode('=?,', array_keys($fields)).'=?';
    query("UPDATE orders SET $assignments, version=version+1 WHERE id=?", [...array_values($fields),$id]);
    if (!empty($_POST['remove_design'])) query("DELETE FROM order_files WHERE order_id=? AND kind='design'", [$id]);
    saveFiles($id, $files);
    if ((int)$row['status'] !== $fields['status']) recordStatus($id, $fields['status'], $admin);
    $db->commit();
    respond(['ok'=>true]);
}

function deleteOrder(): never
{
    $result = query('DELETE FROM orders WHERE id=? AND version=?', [number($_POST['id'] ?? ''), number($_POST['version'] ?? '')]);
    if (!$result->rowCount()) fail('Data sudah berubah atau dihapus. Muat ulang daftar pesanan.', 409);
    respond(['ok'=>true]);
}

function trackOrder(): never
{
    $code = strtoupper(field('code', 24, true));
    $order = query('SELECT code,product,quantity,status FROM order_details WHERE code=?', [$code])->fetch();
    if (!$order) fail('Nomor pesanan tidak ditemukan. Periksa kembali kode dari konfirmasi pesanan.', 404);
    respond(['order'=>$order, 'statuses'=>orderStatuses()]);
}

function orderDetail(int $id): never
{
    $order = query('SELECT * FROM order_details WHERE id=?', [$id])->fetch();
    if (!$order) fail('Pesanan tidak ditemukan.', 404);
    $order['files'] = query('SELECT kind,filename FROM order_files WHERE order_id=?', [$id])->fetchAll(PDO::FETCH_KEY_PAIR);
    $order['history'] = query('SELECT status,actor,created_at FROM order_history WHERE order_id=? ORDER BY id DESC', [$id])->fetchAll();
    respond($order);
}

function downloadFile(int $id): never
{
    $kind = ($_GET['kind'] ?? '') === 'preview' ? 'preview' : 'design';
    $file = query('SELECT filename,content FROM order_files WHERE order_id=? AND kind=?', [$id,$kind])->fetch();
    if (!$file) fail('Berkas tidak ditemukan.', 404);
    header("Content-Security-Policy: default-src 'none'; sandbox");
    header('Content-Type: '.($kind === 'preview' ? 'image/jpeg' : 'application/octet-stream'));
    $mode = $kind === 'preview' ? 'inline' : 'attachment';
    header("Content-Disposition: $mode; filename*=UTF-8''".rawurlencode($file['filename']));
    echo $file['content'];
    exit;
}
