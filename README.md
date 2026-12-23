# Kıyas

[English](README.en.md)

Kurumsal araç kiralama firmalarının fiyatlarını tek sayfada karşılaştırır. Yeri ve tarihleri bir kez girersiniz; Kıyas her firmanın kendi sitesindeki arama sonucunu okur ve hepsini tek listede gösterir. Kiralamayı firmanın sitesinde yaparsınız.

Ücretsiz, reklamsız, hesap gerektirmez. Aramalarınız kaydedilmez.

## Desteklenen firmalar

| Firma | Durum | Not |
|---|---|---|
| Sixt | Çalışıyor | Sixt'in sitesi şu an 30.12.2026'dan sonraki iade tarihleri için fiyat vermiyor; bu aramalarda "araç yok" görünür. |
| Europcar | Çalışıyor | "Firmada aç" doğrudan aynı arama sonucunu açar. |
| Enterprise | Çalışıyor | "Firmada aç" doğrudan aynı arama sonucunu açar. |
| Hertz | Kısmen | Sitede yalnızca birkaç ofis var: İstanbul, İstanbul Havalimanı, İzmir, Çorlu, Tekirdağ. |
| Ziraat Filo | Çalışıyor | 31 şube. "Firmanın sitesini aç" ana sayfayı açar. |
| WindyCar | Çalışıyor | 26 şube. "Firmada aç" doğrudan aynı arama sonucunu açar. |
| Praticar | Çalışıyor | 27 şube. "Firmada aç" doğrudan aynı arama sonucunu açar. |
| Green Motion | Çalışıyor | 30 şube. "Firmanın sitesini aç" ana sayfayı açar. |
| Auto Home | Çalışıyor | 7 şube. Sitenin herkese tek tıkla sunduğu kampanya fiyatı gösterilir. Ek ücretler listedeki ilk aracın sayfasından alınır; denenen araç sınıflarında aynıydı. |
| Zenta Mobility | Çalışıyor | Ankara'da 2 şube. "Firmada aç" doğrudan aynı arama sonucunu açar. |
| Pandora | Çalışıyor | 28 havalimanı. Site yalnızca avro fiyat verir; fiyat o günün TCMB döviz satış kuruyla TL'ye çevrilir, avro fiyatı kartta yazar. |
| Garenta | Bağlantı | Fiyatı okunamıyor (API'si otomatik istekleri engelliyor), ama **Bu aramayı Garenta'da aç** düğmesi aynı yer ve tarihle Garenta'nın sonuç sayfasını açar. |
| Avis | Çalışmıyor | Site otomatik istekleri bir doğrulama sayfasıyla engelliyor; sitesine bağlantı verilir. |
| Budget | Çalışmıyor | Aynı nedenle. |
| Rentgo | Çalışmıyor | Aynı nedenle. |
| Everyday | Yok | Resmî bir site bulunamadı. |

"Çalışıyor", 2026-12-20'de gerçek aramayla denendi demektir. Firmalar sitelerini değiştirdikçe bir kaynak bozulabilir; o zaman yalnızca o firma "Şu an alınamadı" diye görünür, diğerleri çalışmaya devam eder.

## Fiyatlar hakkında

- Gösterilen tutar, firmanın sitesinde herkese açık en düşük toplam fiyattır (çoğunlukla "şimdi öde" indirimi dahil). Firma indirimsiz fiyatı da veriyorsa üstü çizili gösterilir.
- Kredi kartı, üyelik ya da kampanya koduyla açılan indirimler burada görünmez. Bu kodlar kişiye özel olduğu ve giriş gerektirdiği için okunamaz.
- Depozito, muafiyet (hasar sorumluluğu), en düşük sürücü yaşı, ehliyet yılı, kilometre sınırı ve fiyata dahil olan ya da olmayan hizmetler firma sonuç sayfasında veriyorsa gösterilir; vermiyorsa "Firma göstermiyor" yazar.
- Ek sürücü, genç sürücü ve ek güvence ücretleri Ziraat Filo, Green Motion, Auto Home ve Zenta Mobility'de kartın **Koşullar** bölümünde, kiralamanın toplamı ve günlüğüyle yazar; ek sürücü ücreti kartın üstünde de görünür. Bu firmalar ücretleri araç listesiyle ya da bir araç seçilince açılan sayfada verir. Kıyas o sayfayı okur, rezervasyon oluşturmaz.
- Sixt'te güvence paketleri her araç için ayrı bir sayfada, Europcar ve Praticar'da araç sepete eklendikten sonra çıkar; Kıyas bunları okumaz. Diğer firmalar bu ücretleri arama sonucunda vermiyor. Bu kartlarda "Firma göstermiyor" yazar.

## Nasıl kullanılır

1. **Alış ve iade yeri** kutusuna şehir, havalimanı ya da şube adı yazın ve listeden seçin. Birden fazla seçim yapabilirsiniz:
   - **Ankara (tüm şehir)**: her firmanın o şehirdeki merkez şubesi sorgulanır.
   - **Ankara Esenboğa Havalimanı (ESB)**: havalimanındaki bütün firmalar sorgulanır.
   - **Ankara YHT Gar**, **İstanbul Kadıköy** gibi gar, AVM ve semtler: birden çok firmanın şubesi olan her nokta tek seçenektir; firmaların oradaki bütün şubeleri sorgulanır. Firmalar aynı yeri farklı yazsa da (YHT Gar, Tren Garı, Yüksek Hızlı Tren Garı) tek noktada toplanır.
   - **Ankara: bütün şubeler**: şehirdeki her firmanın her şubesi sorgulanır (25 şubeye kadar olan şehirlerde çıkar).
   - Tek tek şubeler, örneğin Enterprise **Ankara YHT Gar**.
   Araç aldığınız şubeye iade edilir. Tek aramada en fazla 25 şube sorgulanır.
2. Alış ve iade tarihini ve saatini seçin. İsterseniz **Sürücü yaşı** ve **Ehliyet süresi**ni de girin; size uymayan araçlar gizlenir.
3. **Fiyatları getir**'e basın. Her şubenin sonucu geldikçe listeye eklenir.
4. **Filtrele ve sırala** bölümünden vites, en yüksek toplam fiyat, en yüksek depozito, günlük kilometre, araç sınıfı, yakıt, firma ve şube seçin. Bir bilgiyi vermeyen firmanın aracı o filtreyle gizlenmez; kartında "Firma göstermiyor" yazar.
5. Beğendiğiniz aracın **Firmada aç** düğmesine basın. Sixt, Hertz, Ziraat Filo, Green Motion, Auto Home ve Pandora'da düğme **Firmanın sitesini aç** olur ve ana sayfayı açar; aramayı orada bir kez daha yapmanız gerekir.

Dil ve tema sağ üstten değiştirilir. Seçiminiz yalnızca tarayıcınızda saklanır.

## Gizlilik

- Çerez, analitik ve izleme kodu yok. Dil ve tema seçimi tarayıcınızın yerel depolamasında durur.
- Arama yaptığınızda tarayıcınız yalnızca fiyat sunucusuna (Cloudflare Workers) seçtiğiniz konumu ve tarihleri gönderir. Sunucu bunları hiçbir yere kaydetmez.
- Fiyat sunucusu şu adreslere istek atar: `www.sixt.com.tr`, `www.europcar.com.tr`, `www.enterprise.com.tr`, `www.hertz.com.tr`, `api.ziraatfilo.com.tr`, `www.windycar.com.tr`, `apigw.praticar.com`, `greenmotion.com.tr`, `booking.greenmotion.com.tr`, `www.autohome.com.tr`, `www.zentamobility.com`, `www.pandorarentacar.com`; Pandora'nın avro fiyatı için `www.tcmb.gov.tr` (döviz kuru). Firmalar bir Cloudflare sunucusundan gelen arama görür; sizin IP adresinizi ve tarayıcı bilgilerinizi görmez.
- Araç fotoğrafları doğrudan firmaların sunucularından yüklenir: `www.sixt.com.tr`, `rentocloud.ams3.digitaloceanspaces.com` (Europcar), `website-car-images.enterprise.com.tr`, `static.hertz.com.tr`, `cdn.ziraatfilo.com.tr`, `www.windycar.com.tr`, `s3.garenta.com.tr` (Praticar), `gmvrl.fusemetrix.com` (Green Motion), `cdn.garajlar.com` (Auto Home), `www.zentamobility.com`, `www.pandorarentacar.com`. Bu sunucular IP adresinizi görür; sitemizin adresi gönderilmez.
- **Firmada aç**'a bastığınızda doğrudan firmanın sitesine gidersiniz; oradan sonrası firmanın gizlilik koşullarına tabidir.
- Sunucu yalnızca bu sitenin adresinden gelen istekleri kabul eder. Bu, tarayıcı dışı araçların sunucuyu kullanmasını tamamen engellemez; amaç sunucunun başka sitelerce kullanılmasını önlemektir.

## Varsayımlar

- "Tüm şehir" seçimi, firmanın o şehirdeki merkez şubesini sorgular. Başka bir şubedeki fiyat farklı olabilir; her kartta şube adı yazar.
- Garenta'nın şube listesi 2026-12-20'de sitesinden alındı (`data/snapshots/garenta-branches.json`); yeni açılan bir Garenta şubesi listeye elle eklenir.
- Farklı yere iade şimdilik yok.
- Saatler Türkiye saatidir.

## Kaynaktan derleme

Node.js 22 gerekir.

```bash
npm ci
npm run check
```

Fiyat sunucusunu ve siteyi yerelde çalıştırmak için iki ayrı terminalde:

```bash
npm run worker:dev
```

```bash
npm run dev
```

Site `http://localhost:5173` adresinde açılır. Şube listesini firmaların sitesinden yenilemek için:

```bash
npm run locations:update
```

### Yayına alma

`main`'e gelen her commit sonrası **Deploy** iş akışı çalışır: fiyat sunucusunu Cloudflare Workers'a, siteyi GitHub Pages'a yükler. Gerekenler:

- Repo secret'ları: `CLOUDFLARE_API_TOKEN` ("Edit Cloudflare Workers" şablonuyla oluşturulan token) ve `CLOUDFLARE_ACCOUNT_ID`. Yoksa sunucu adımı uyarıyla atlanır.
- Settings → Pages → Source: **GitHub Actions**.
- İsteğe bağlı repo değişkeni `KIYAS_API_URL`: sunucu adresi otomatik bulunamazsa ya da başka bir adres kullanılacaksa.
- Site başka bir adreste yayımlanacaksa `wrangler.toml`'daki `ALLOWED_ORIGINS`'e eklenir.

## Lisans

[GPLv3](LICENSE). Kıyas'ın firmalarla bir bağlantısı yoktur; marka adları yalnızca fiyatın hangi firmaya ait olduğunu göstermek için yazılır.
