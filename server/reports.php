<?php
declare(strict_types=1);

const LIST_COLUMNS = 'id,code,name,phone,product,quantity,status,total,paid,created_at';

function dashboard(): never
{
    $summary = query('SELECT COUNT(*) AS orders, COALESCE(SUM(status=0),0) AS fresh,
        COALESCE(SUM(status BETWEEN 1 AND 7),0) AS active,
        COALESCE(SUM(status=8),0) AS finished,
        COALESCE(SUM(IF(status<>9,paid,0)),0) AS revenue FROM orders')->fetch();
    $days = ($_GET['days'] ?? '') === '30' ? 30 : 7;
    $start = new DateTimeImmutable('-'.($days-1).' days');
    $dates = [];
    for ($i=0; $i<$days; $i++) $dates[$start->modify("+$i days")->format('Y-m-d')] = 0;
    $daily = query('SELECT DATE(created_at),COUNT(*) FROM orders WHERE created_at>=? GROUP BY DATE(created_at)',
        [$start->format('Y-m-d')])->fetchAll(PDO::FETCH_KEY_PAIR);
    $latest = query('SELECT '.LIST_COLUMNS.' FROM order_details ORDER BY id DESC LIMIT 5')->fetchAll();
    $products = query('SELECT product, SUM(quantity) AS qty FROM order_details WHERE status<>9
        GROUP BY product ORDER BY qty DESC,product LIMIT 5')->fetchAll();
    respond(['summary'=>$summary, 'series'=>array_replace($dates,$daily), 'latest'=>$latest, 'products'=>$products]);
}

function searchTerms(): array
{
    $q = $_GET['q'] ?? '';
    if (!is_string($q) || mb_strlen($q)>100) fail('Kata pencarian terlalu panjang.');
    $literal = '%'.addcslashes(trim($q), '%_\\').'%';
    $phone = preg_replace('/[\s()+.-]/', '', $q);
    if (!ctype_digit($phone)) return [$literal, $literal];
    if (str_starts_with($phone, '08')) $phone = '62'.substr($phone, 1);
    return [$literal, '%'.$phone.'%'];
}

function listOrders(bool $export = false): never
{
    $where = ['1=1'];
    $params = [];
    if (($_GET['q'] ?? '') !== '') {
        $where[] = '(name LIKE ? OR phone LIKE ? OR code LIKE ?)';
        [$q, $phone] = searchTerms();
        $params = [$q, $phone, $q];
    }
    if (($_GET['phone'] ?? '') !== '') {
        $where[] = 'phone=?';
        $params[] = $_GET['phone'];
    }
    if (($_GET['status'] ?? '') === 'active') {
        $where[] = 'status BETWEEN 1 AND 7';
    } elseif (($_GET['status'] ?? '') !== '') {
        $where[] = 'status=?';
        $params[] = number($_GET['status'], 0, 9);
    }
    if (($_GET['product'] ?? '') !== '') {
        $where[] = 'product=?';
        $params[] = $_GET['product'];
    }
    foreach (['from'=>'created_at >= ?', 'to'=>'created_at < DATE_ADD(?, INTERVAL 1 DAY)'] as $key=>$condition) {
        $day = $_GET[$key] ?? '';
        if ($day === '') continue;
        if (!is_string($day) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D', $day) || date('Y-m-d', strtotime($day) ?: 0) !== $day) {
            fail('Tanggal belum valid.');
        }
        $where[] = $condition;
        $params[] = $day;
    }
    if (!empty($_GET['from']) && !empty($_GET['to']) && $_GET['from'] > $_GET['to']) fail('Tanggal awal melewati tanggal akhir.');
    $filter = ' FROM order_details WHERE '.implode(' AND ', $where);
    $sql = 'SELECT '.LIST_COLUMNS.',status_name'.$filter.' ORDER BY id '.(($_GET['sort'] ?? '') === 'old' ? 'ASC' : 'DESC');
    if ($export) exportOrders(query($sql, $params));
    $page = number($_GET['page'] ?? 1, 1, 1000000);
    $stats = query('SELECT COUNT(*) AS records, COALESCE(SUM(IF(status<>9,total,0)),0) AS total,
        COALESCE(SUM(IF(status<>9,paid,0)),0) AS paid'.$filter, $params)->fetch();
    $orders = query($sql.' LIMIT 10 OFFSET '.(($page-1)*10), $params)->fetchAll();
    respond(['rows'=>$orders,'stats'=>$stats]);
}

function exportOrders(PDOStatement $orders): never
{
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="merchora-'.date('Ymd').'.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF");
    fputcsv($out, ['Kode','Tanggal WIB','Nama','WhatsApp','Produk','Jumlah','Status','Nilai (Rp)','Dibayar (Rp)'], ',', '"', '');
    while ($row = $orders->fetch()) {
        $name = preg_match('/^[\s\x00-\x20]*[=+@-]/u', $row['name']) ? "'".$row['name'] : $row['name'];
        fputcsv($out, [$row['code'],$row['created_at'],$name,$row['phone'],$row['product'],$row['quantity'],
            $row['status_name'],$row['total'],$row['paid']], ',', '"', '');
    }
    exit;
}

function customers(): never
{
    $page = number($_GET['page'] ?? 1, 1, 1000000);
    $terms = searchTerms();
    $filter = ' FROM orders WHERE customer_id IN (SELECT customer_id FROM order_details WHERE name LIKE ? OR phone LIKE ?)';
    $records = query('SELECT COUNT(DISTINCT customer_id)'.$filter, $terms)->fetchColumn();
    $rows = query('SELECT grouped.*,o.name,c.phone FROM (SELECT customer_id, MAX(id) AS latest, COUNT(*) AS orders,
        SUM(IF(status<>9,paid,0)) AS paid, MAX(created_at) AS last_order'.$filter.'
        GROUP BY customer_id) grouped JOIN orders o ON o.id=grouped.latest
        JOIN customers c ON c.id=grouped.customer_id ORDER BY latest DESC LIMIT 10 OFFSET '.(($page-1)*10),
        $terms)->fetchAll();
    respond(['rows'=>$rows,'stats'=>['records'=>$records]]);
}
