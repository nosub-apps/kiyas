# Değişiklik günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/), sürüm numaraları [SemVer](https://semver.org/lang/tr/).

## [Yayımlanmadı]

### Eklenenler

- Garenta: aynı aramayı Garenta'nın sitesinde açan bağlantı (fiyatı okunamıyor).
- Avis ve Budget satırında firmanın sitesine bağlantı.

## [0.1.0] - 2026-12-20

### Eklenenler

- Sixt, Europcar, Enterprise ve Hertz'in arama sonuçlarını tek listede gösteren site ve Cloudflare Worker.
- 36 havalimanı ve 36 şehir içi konum; her firma o konumdaki kendi şubesiyle sorgulanır.
- Fiyat, depozito, muafiyet, en düşük sürücü yaşı, ehliyet yılı, kilometre sınırı, fiyata dahil olan ve olmayan hizmetler.
- Vites, yakıt, araç sınıfı ve firmaya göre süzme; fiyat ve depozitoya göre sıralama.
- Türkçe ve İngilizce; Açık, Koyu ve Sistem teması.

### Bilinen eksikler

- Garenta, Avis ve Budget'ın fiyatları okunamıyor: siteleri otomatik istekleri doğrulama sayfasıyla engelliyor.
- Hertz yalnızca 5 konumda (İstanbul, İstanbul Havalimanı, İzmir, Çorlu, Tekirdağ).
