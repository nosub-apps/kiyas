# Değişiklik günlüğü

Biçim [Keep a Changelog](https://keepachangelog.com/tr-TR/1.1.0/), sürüm numaraları [SemVer](https://semver.org/lang/tr/).

## [Yayımlanmadı]

### Eklenenler

- Ek sürücü, genç sürücü ve ek güvence ücretleri (Ziraat Filo, Green Motion, Auto Home, Zenta Mobility): kartın Koşullar bölümünde toplam ve günlük fiyatla; ek sürücü ücreti kartın üstünde.
- Site simgesi; mobil tarayıcının adres çubuğu temaya uyar.
- Yeni firmalar: Ziraat Filo (31 şube), WindyCar (26), Praticar (27), Green Motion (30), Auto Home (7), Zenta Mobility (2), Pandora (28 havalimanı; avro fiyat TCMB kuruyla TL'ye çevrilir). Toplam 513 şube.
- Gar, AVM ve semt seçimi: birden çok firmanın şubesi olan her nokta (Ankara YHT Gar, İstanbul Kadıköy gibi 44 nokta) tek seçenekle bütün firmalarıyla aranır.
- Sınıfı "Büyük" yazan araçlar (ACRISS F/G) Büyük segmentinde listelenir.
- Rentgo satırında firmanın sitesine bağlantı (site otomatik istekleri doğrulama sayfasıyla engelliyor).
- Vites seçimi arama formunda; sonuçlar baştan seçilen vitese göre listelenir.
- Filtre paneli geniş ekranda kendi içinde kayar, sayfa yerinde kalır.
- Tarih alanı ve takvim sitenin diline uyar: Türkçede 27.12.2026 ve Pazartesi'yle başlayan hafta, İngilizcede Dec 27, 2026.
- Şube seçimi: şehir, havalimanı ya da şube adı yazılarak aranır; bir şehrin tamamı, bir havalimanı, şehirdeki bütün şubeler ya da tek tek şubeler birlikte seçilebilir. Tüm firmaların tüm şubeleri listede (362 şube).
- Araç fotoğrafı, aşan km ücreti (Sixt, Enterprise), günlük fiyat ve ehliyet süresi kartta.
- Sürücü yaşı ve ehliyet süresi arama formunda; uymayan araçlar gizlenir.
- Yeni filtreler: en yüksek toplam fiyat, en yüksek depozito, günlük kilometre, şube.
- Garenta: aynı aramayı Garenta'nın sitesinde açan bağlantı (fiyatı okunamıyor).
- Avis ve Budget satırında firmanın sitesine bağlantı.

### Düzeltilenler

- Auto Home'da bazı model adları vites, yakıt ve "veya benzeri"yi iki kez yazıyordu.
- Yer seçmeden aramaya basınca imleç yer kutusuna gider; tarih düğmelerinin ekran okuyucu adı görünen tarihle başlar.
- Mobilde sürücü yaşı seçeneği kesilmiyor ("Fark etmez").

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
