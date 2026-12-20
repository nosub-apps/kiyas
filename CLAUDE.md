# Çalışma talimatları

Kıyas, NoSub Apps'e ait bir web sitesidir: kurumsal araç kiralama firmalarının fiyatlarını tek sayfada karşılaştırır. Standartlar: https://raw.githubusercontent.com/nosub-apps/roadmap/main/STANDARTLAR.md

## Standartlardan farkı

- Uygulama değil web sitesidir: APK ya da masaüstü paketi yok, `app-template` kullanılmaz. Platform kuralı (standart 6) yerine site masaüstü ve mobil tarayıcıda çalışır.
- Ağ bağlantısı işin kendisidir: Worker yalnızca arama gelince firmaların sitesine istek atar. Yeni bir adres eklenirse README'deki Gizlilik bölümü güncellenir.
- Sürüm paketi yoktur; `main`'e gelen her commit GitHub Pages ve Cloudflare Workers'a yüklenir. CHANGELOG yine tutulur.
- Ayarlar (dil, tema) tarayıcının `localStorage`'ında durur. Çerez, analitik ve kullanıcı kaydı yok.

Her zaman geçerli: telemetri, reklam, hesap ve ücretli özellik yok; bağımlılık lisansı GPLv3 uyumlu; başka bir ürünün adı, logosu ya da tasarımı kullanılmaz (firma adları yalnızca karşılaştırılan firmayı belirtmek için yazılır); token ve şifre repoya yazılmaz.

## Yapı

- `src/worker/`: Cloudflare Worker. `handler.ts` istekleri doğrular, `sources/<firma>.ts` her firmanın arama akışı ve ayrıştırıcısı.
- `src/web/`: site. Özelliğe göre klasörler (`search`, `results`, `settings`, `theme`, `i18n`). Renkler yalnızca `src/web/theme/tokens.ts`'te, metinler `src/web/i18n/*.json`'da.
- `src/shared/`: iki tarafın ortak tipleri ve saf işlevleri.
- `data/locations.json`: konum → firma şubesi eşlemesi. Elle düzenlenmez, `npm run locations:update` ile üretilir.
- `test/fixtures/`: firmalardan kaydedilmiş yanıtlar. Ayrıştırıcı testleri ağa çıkmaz.

## Yeni firma eklemek

1. Arama akışını gerçek isteklerle çöz, yanıtı `test/fixtures`'a kaydet (kişisel veri ve token'ları sil).
2. `src/worker/sources/<firma>.ts` yaz, `registry.ts`'e ekle, ayrıştırıcı testini yaz.
3. Şube listesini `scripts/update-locations.mjs`'e ekle, `firms.ts` ve dil dosyalarını güncelle.
4. Çalıştırıp görmediğin firmaya "çalışıyor" deme; README'deki firma tablosunu güncelle.

## Komutlar

- Kontrol: `npm run check` (çeviri, lint, tip, test)
- Geliştirme: `npm run worker:dev` ve `npm run dev`

Commit mesajları Türkçe, Türkçe karaktersiz, kısa ve sade. Ortak yazar satırı ya da araç imzası eklenmez.
