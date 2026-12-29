# Mixon

## Update tanpa Play Store

1. Naikkan `versionCode` dan `versionName` di `version.json`, juga `APP_VERSION` di `js/16-update.js`.
2. Taruh APK baru di server, lalu ganti `apkUrl` di `version.json` bila alamatnya berubah (sekarang: `https://mikaylatech.web.id/mixon/download`).
3. Push ke GitHub. Klien klik **Cek Update** di aplikasi, download, lalu install menimpa yang lama. Data aman.
