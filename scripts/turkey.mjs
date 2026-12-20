// Provinces and the airports the site offers as pick-up points.

export const PROVINCES = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya', 'Ardahan', 'Artvin',
  'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa',
  'Çanakkale', 'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum',
  'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul', 'İzmir',
  'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kilis', 'Kırıkkale', 'Kırklareli',
  'Kırşehir', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir',
  'Niğde', 'Ordu', 'Osmaniye', 'Rize', 'Sakarya', 'Samsun', 'Şanlıurfa', 'Siirt', 'Sinop', 'Şırnak', 'Sivas',
  'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak',
];

// Districts that firms list without their province.
export const DISTRICT_PROVINCE = {
  adapazari: 'Sakarya', izmit: 'Kocaeli', gebze: 'Kocaeli', corlu: 'Tekirdağ', bodrum: 'Muğla',
  fethiye: 'Muğla', marmaris: 'Muğla', dalaman: 'Muğla', alanya: 'Antalya', kusadasi: 'Aydın',
  edremit: 'Balıkesir', iskenderun: 'Hatay', cesme: 'İzmir', urgup: 'Nevşehir', tarsus: 'Mersin',
  umraniye: 'İstanbul',
};

export const AIRPORTS = [
  { iata: 'IST', tr: 'İstanbul Havalimanı', en: 'Istanbul Airport', province: 'İstanbul', lat: 41.2753, lon: 28.7519 },
  { iata: 'SAW', tr: 'Sabiha Gökçen Havalimanı', en: 'Sabiha Gökçen Airport', province: 'İstanbul', lat: 40.8986, lon: 29.3092 },
  { iata: 'ESB', tr: 'Ankara Esenboğa Havalimanı', en: 'Ankara Esenboğa Airport', province: 'Ankara', lat: 40.1281, lon: 32.9951 },
  { iata: 'ADB', tr: 'İzmir Adnan Menderes Havalimanı', en: 'Izmir Adnan Menderes Airport', province: 'İzmir', lat: 38.2924, lon: 27.157 },
  { iata: 'AYT', tr: 'Antalya Havalimanı', en: 'Antalya Airport', province: 'Antalya', lat: 36.8987, lon: 30.8005 },
  { iata: 'GZP', tr: 'Alanya Gazipaşa Havalimanı', en: 'Alanya Gazipaşa Airport', province: 'Antalya', lat: 36.2992, lon: 32.3006 },
  { iata: 'COV', tr: 'Çukurova Havalimanı (Adana-Mersin)', en: 'Çukurova Airport (Adana-Mersin)', province: 'Mersin', lat: 36.887, lon: 35.068 },
  { iata: 'DLM', tr: 'Dalaman Havalimanı', en: 'Dalaman Airport', province: 'Muğla', lat: 36.7131, lon: 28.7925 },
  { iata: 'BJV', tr: 'Bodrum Milas Havalimanı', en: 'Bodrum Milas Airport', province: 'Muğla', lat: 37.2506, lon: 27.6643 },
  { iata: 'GZT', tr: 'Gaziantep Havalimanı', en: 'Gaziantep Airport', province: 'Gaziantep', lat: 36.9472, lon: 37.4787 },
  { iata: 'TZX', tr: 'Trabzon Havalimanı', en: 'Trabzon Airport', province: 'Trabzon', lat: 40.9951, lon: 39.7897 },
  { iata: 'ASR', tr: 'Kayseri Havalimanı', en: 'Kayseri Airport', province: 'Kayseri', lat: 38.7704, lon: 35.4954 },
  { iata: 'DIY', tr: 'Diyarbakır Havalimanı', en: 'Diyarbakır Airport', province: 'Diyarbakır', lat: 37.8939, lon: 40.201 },
  { iata: 'ERZ', tr: 'Erzurum Havalimanı', en: 'Erzurum Airport', province: 'Erzurum', lat: 39.9565, lon: 41.1702 },
  { iata: 'MLX', tr: 'Malatya Havalimanı', en: 'Malatya Airport', province: 'Malatya', lat: 38.4353, lon: 38.091 },
  { iata: 'MQM', tr: 'Mardin Havalimanı', en: 'Mardin Airport', province: 'Mardin', lat: 37.2233, lon: 40.6317 },
  { iata: 'SZF', tr: 'Samsun Çarşamba Havalimanı', en: 'Samsun Çarşamba Airport', province: 'Samsun', lat: 41.2545, lon: 36.5671 },
  { iata: 'VAN', tr: 'Van Ferit Melen Havalimanı', en: 'Van Ferit Melen Airport', province: 'Van', lat: 38.4682, lon: 43.3323 },
  { iata: 'GNY', tr: 'Şanlıurfa GAP Havalimanı', en: 'Şanlıurfa GAP Airport', province: 'Şanlıurfa', lat: 37.4457, lon: 38.8956 },
  { iata: 'KYA', tr: 'Konya Havalimanı', en: 'Konya Airport', province: 'Konya', lat: 37.979, lon: 32.5619 },
  { iata: 'NAV', tr: 'Kapadokya Havalimanı', en: 'Cappadocia Airport', province: 'Nevşehir', lat: 38.7719, lon: 34.5345 },
  { iata: 'HTY', tr: 'Hatay Havalimanı', en: 'Hatay Airport', province: 'Hatay', lat: 36.3628, lon: 36.2822 },
  { iata: 'EZS', tr: 'Elazığ Havalimanı', en: 'Elazığ Airport', province: 'Elazığ', lat: 38.6069, lon: 39.2914 },
  { iata: 'ERC', tr: 'Erzincan Havalimanı', en: 'Erzincan Airport', province: 'Erzincan', lat: 39.7102, lon: 39.527 },
  { iata: 'CKZ', tr: 'Çanakkale Havalimanı', en: 'Çanakkale Airport', province: 'Çanakkale', lat: 40.1377, lon: 26.4268 },
  { iata: 'EDO', tr: 'Balıkesir Koca Seyit Havalimanı (Edremit)', en: 'Balıkesir Koca Seyit Airport (Edremit)', province: 'Balıkesir', lat: 39.5546, lon: 27.0138 },
  { iata: 'DNZ', tr: 'Denizli Çardak Havalimanı', en: 'Denizli Çardak Airport', province: 'Denizli', lat: 37.7856, lon: 29.7013 },
  { iata: 'KCM', tr: 'Kahramanmaraş Havalimanı', en: 'Kahramanmaraş Airport', province: 'Kahramanmaraş', lat: 37.5388, lon: 36.9535 },
  { iata: 'OGU', tr: 'Ordu-Giresun Havalimanı', en: 'Ordu-Giresun Airport', province: 'Ordu', lat: 40.9668, lon: 38.08 },
  { iata: 'RZV', tr: 'Rize-Artvin Havalimanı', en: 'Rize-Artvin Airport', province: 'Rize', lat: 41.179, lon: 40.851 },
  { iata: 'KZR', tr: 'Kütahya Zafer Havalimanı', en: 'Kütahya Zafer Airport', province: 'Kütahya', lat: 39.1114, lon: 30.1283 },
  { iata: 'VAS', tr: 'Sivas Nuri Demirağ Havalimanı', en: 'Sivas Nuri Demirağ Airport', province: 'Sivas', lat: 39.8138, lon: 36.9035 },
  { iata: 'YEI', tr: 'Bursa Yenişehir Havalimanı', en: 'Bursa Yenişehir Airport', province: 'Bursa', lat: 40.2552, lon: 29.5626 },
  { iata: 'BAL', tr: 'Batman Havalimanı', en: 'Batman Airport', province: 'Batman', lat: 37.929, lon: 41.116 },
  { iata: 'BGG', tr: 'Bingöl Havalimanı', en: 'Bingöl Airport', province: 'Bingöl', lat: 38.861, lon: 40.592 },
  { iata: 'KSY', tr: 'Kars Harakani Havalimanı', en: 'Kars Harakani Airport', province: 'Kars', lat: 40.562, lon: 43.115 },
  { iata: 'MSR', tr: 'Muş Sultan Alparslan Havalimanı', en: 'Muş Sultan Alparslan Airport', province: 'Muş', lat: 38.748, lon: 41.661 },
  { iata: 'AOE', tr: 'Eskişehir Hasan Polatkan Havalimanı', en: 'Eskişehir Hasan Polatkan Airport', province: 'Eskişehir', lat: 39.81, lon: 30.519 },
  { iata: 'TEQ', tr: 'Tekirdağ Çorlu Havalimanı', en: 'Tekirdağ Çorlu Airport', province: 'Tekirdağ', lat: 41.1382, lon: 27.9191 },
];

// For firms that publish no coordinates (Hertz, WindyCar): the airport a branch name points at.
export const AIRPORT_BY_NAME = [
  [/istanbul havalimani/, 'IST'],
  [/sabiha/, 'SAW'],
  [/izmir havalimani/, 'ADB'],
  [/adana havalimani|cukurova/, 'COV'],
  [/antalya havalimani/, 'AYT'],
  [/esenboga|ankara havalimani/, 'ESB'],
  [/bodrum/, 'BJV'],
  [/dalaman/, 'DLM'],
];
