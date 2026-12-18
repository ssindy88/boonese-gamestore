# Boonese Gaming: QA & Performance Testing

Proyek QA / Performance Engineering untuk **Boonese Gaming**, marketplace game key digital berbasis NestJS dan SQLite.
Repositori ini berisi unit testing, load testing, telemetri Prometheus, dan dashboard Grafana.

## Daftar Isi

- [Tech Stack](#tech-stack)
- [Menjalankan Aplikasi](#menjalankan-aplikasi)
- [Task 1: Unit Testing (Jest)](#task-1-unit-testing-jest)
- [Task 2: Load Testing (k6)](#task-2-load-testing-k6)
- [Task 3: Prometheus Metrics](#task-3-prometheus-metrics)
- [Task 4: Grafana Dashboard](#task-4-grafana-dashboard)

## Tech Stack

| Tools | Versi |
|---|---|
| Node.js | 22.16.0 |
| NestJS | 11.0.12 |
| Grafana k6 | 2.0.0 |
| Prometheus | 3.12.0 |
| Grafana OSS | 13.0.2 |

## Menjalankan Aplikasi

```bash
# install dependency
npm install

# jalankan aplikasi
npm run start:dev
```

Aplikasi berjalan di **http://localhost:3030**. Cek dengan membuka `http://localhost:3030/games`.

---

## Task 1: Unit Testing (Jest)

**File:** [`src/transactions/transactions.controller.spec.ts`](./src/transactions/transactions.controller.spec.ts)

### Skenario

| No | Skenario | Request | Ekspektasi |
|---|---|---|---|
| 1 | Successful purchase | `POST /transactions/purchase` dengan `userId` dan `gameId` valid | Status 201, `key` ada di response, status key di database menjadi `SOLD` |
| 2 | Out of stock | `POST /transactions/purchase` untuk game tanpa key `AVAILABLE` | Status 400, tidak ada record baru di tabel `transactions` |
| 3 | Game not found | Request untuk gameId yang tidak ada di database | Status 404 |

> **Catatan:** Pada deskripsi soal disebutkan properti `keyCode`, namun pada implementasi asli `src/transactions/transactions.service.ts` bawaan proyek (belum pernah diubah sejak *initial commit*), endpoint `POST /transactions/purchase` mengembalikan properti bernama `key` (`{ transactionId, game, key }`). Oleh karena itu, assertion pada unit test disesuaikan menggunakan `response.body.key`.


### Cara Menjalankan

```bash
# menjalankan seluruh unit test
npm test

# (opsional) menjalankan unit test beserta laporan code coverage
npm run test:cov
```

### Hasil Pengujian

| Metrik | Hasil |
|---|---|
| Test Suites | **1 passed**, 1 total ✅ |
| Tests | **3 passed**, 3 total ✅ |
| Waktu Eksekusi | ~1.70 s |

### Screenshot Hasil Pengujian

<img width="1920" height="1080" alt="Unit_test_coverage" src="https://github.com/user-attachments/assets/8336b378-7593-4cd4-8e51-ad57c1b36434" />

**Kesimpulan:** seluruh skenario unit testing pada alur transaksi pembelian game key berjalan sesuai spesifikasi dan lulus pengujian tanpa error.



---

## Task 2: Load Testing (k6)

**File:** [`test-load.js`](./test-load.js)

### Prasyarat

- [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) terinstal (`k6 version`)
- Aplikasi sedang berjalan di `http://localhost:3030`

### Konfigurasi

| Parameter | Nilai |
|---|---|
| Ramp-up | 0 → 50 VU selama 15 detik |
| Steady load | 50 VU selama 30 detik |
| Ramp-down | 50 → 0 VU selama 15 detik |
| Total durasi | 60 detik |
| Skenario | `GET /games`, lalu `sleep(0.5)` |

### Threshold

| Metrik | Kriteria |
|---|---|
| `http_req_duration` | p(95) < 250 ms |
| `http_req_failed` | rate < 2% |

### Cara Menjalankan

```bash
k6 run test-load.js
```

### Hasil Pengujian

| Metrik | Hasil |
|---|---|
| `http_req_duration` (avg) | 1.25 ms |
| `http_req_duration` (p90) | 1.81 ms |
| `http_req_duration` (p95) | **2.04 ms** ✅ |
| `http_req_duration` (max) | 4.41 ms |
| `http_req_failed` | **0.00%** (0 dari 4525) ✅ |
| `checks` (status 200) | 100% (4525 dari 4525) ✅ |
| Total request | 4525 (≈ 75 req/s) |
| Total iterasi | 4525 |
| VU maksimum | 50 ✅ |

### Screenshot Hasil Pengujian

<img src="./documentations/test-load-result1.png" width="800" alt="k6 Load Test Result">
<img src="./documentations/test-load-result2.png" width="800" alt="k6 Load Test Result">

> **Catatan:** Hasil pengujian di atas merupakan hasil dari satu kali (*single run*) eksekusi k6. Nilai metrik seperti response time, jumlah request, dan throughput dapat berbeda pada setiap pengujian karena dipengaruhi oleh kondisi sistem, beban server, serta penggunaan sumber daya saat pengujian berlangsung. Oleh karena itu, hasil tersebut merepresentasikan performa aplikasi pada saat pengujian dilakukan, bukan nilai yang selalu tetap.

**Kesimpulan:** seluruh threshold terpenuhi. Endpoint `GET /games` stabil pada beban 50 pengguna bersamaan, tanpa request gagal dan dengan waktu respons p(95) sebesar 2.04 ms.


---

## Task 3: Prometheus Metrics

**File:** `src/metrics/metrics.service.ts` dan `prometheus.yml`

### Metrics Service

- Endpoint: `http://localhost:3030/metrics`
- Metrik yang dikumpulkan: memory, uptime, CPU

Endpoint `/metrics` menampilkan metrics aplikasi dalam format Prometheus exposition format, yang terdiri dari HELP, TYPE, dan nilai aktual setiap metric.

<!-- TODO: jelaskan singkat cara kerja metrics service dan nama metrik yang diekspos -->

### Konfigurasi Prometheus

| Parameter | Nilai |
|---|---|
| Scrape interval | 5 detik |
| Target | `localhost:3030` |

### Cara Menjalankan

```bash
# perintah menjalankan Prometheus
prometheus --config.file=prometheus.yml
```

Prometheus UI: `http://localhost:9090`

### Hasil Metrics Endpoint

<!-- TODO: tempel screenshot halaman Status > Targets (UP) dan contoh query -->

<img src="./documentations/test prometheus.png" width="800" alt="k6 Load Test Result">

### Screenshot Hasil Pengujian

<img src="./documentations/Test_prometheus.result.png" width="800" alt="k6 Load Test Result">

---

## Task 4: Grafana Dashboard

**File:** `boonese-gaming-dashboard.json`

### Setup

1. Jalankan Grafana (`http://localhost:3000`)
2. Tambahkan data source **Prometheus** (`http://localhost:9090`)
3. Import `boonese-gaming-dashboard.json` lewat **Dashboards > New > Import**

   Dashboard di-export dengan opsi **Export for sharing externally**, jadi saat import Grafana akan meminta memilih data source Prometheus.

### Panel

| Panel | Visualisasi | Satuan / Format | Query PromQL |
|---|---|---|---|
| Memory Usage | Gauge | MB (decmbytes) | `process_resident_memory_bytes{job="prometheus"} / 1024 / 1024` |
| Process Uptime | Stat | Duration (s): hari, jam, menit, detik | `time() - process_start_time_seconds{job="prometheus"}` |
| System CPU Usage | Time Series | Percent (0-100) | `rate(process_cpu_seconds_total{job="prometheus"}[1m]) * 100` |

### Screenshot Hasil Pengujian

![Dashboard Grafana saat load test k6](documentations/grafana-dashboard-load.png)

Screenshot diambil saat pengujian k6 berjalan sehingga panel System CPU Usage terlihat naik.
