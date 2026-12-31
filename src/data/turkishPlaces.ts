import type {LatLngPoint, PlaceSuggestion} from '../types';

interface StaticPlaceEntry {
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
}

/**
 * Ücretsiz açık kaynak API'leri gereksiz sorgularla yormamak için
 * yerleşik Türkiye şehir, ilçe ve popüler sahil/gezi noktaları listesi.
 */
const STATIC_PLACE_ENTRIES: StaticPlaceEntry[] = [
  // Popüler Büyükşehirler & Sahil / Gezi Noktaları
  {name: 'İstanbul', subtitle: 'Türkiye', lat: 41.0082, lng: 28.9784},
  {name: 'Ankara', subtitle: 'Türkiye', lat: 39.9334, lng: 32.8597},
  {name: 'İzmir', subtitle: 'Türkiye', lat: 38.4237, lng: 27.1428},
  {name: 'Antalya', subtitle: 'Türkiye', lat: 36.8969, lng: 30.7133},
  {name: 'Bursa', subtitle: 'Türkiye', lat: 40.1885, lng: 29.061},
  {name: 'Muğla', subtitle: 'Türkiye', lat: 37.2153, lng: 28.3636},
  {name: 'Aydın', subtitle: 'Türkiye', lat: 37.856, lng: 27.8416},
  {name: 'Kuşadası', subtitle: 'Aydın, Türkiye', lat: 37.8579, lng: 27.2562},
  {name: 'Selçuk (Efes)', subtitle: 'İzmir, Türkiye', lat: 37.9488, lng: 27.3688},
  {name: 'Şirince', subtitle: 'Selçuk, İzmir', lat: 37.9437, lng: 27.4342},
  {name: 'Çeşme', subtitle: 'İzmir, Türkiye', lat: 38.3235, lng: 26.3065},
  {name: 'Alaçatı', subtitle: 'Çeşme, İzmir', lat: 38.2827, lng: 26.3773},
  {name: 'Urla', subtitle: 'İzmir, Türkiye', lat: 38.3228, lng: 26.7642},
  {name: 'Seferihisar', subtitle: 'İzmir, Türkiye', lat: 38.1972, lng: 26.8389},
  {name: 'Sığacık', subtitle: 'Seferihisar, İzmir', lat: 38.1951, lng: 26.7834},
  {name: 'Karşıyaka', subtitle: 'İzmir, Türkiye', lat: 38.4557, lng: 27.1197},
  {name: 'Bostanlı Sahili', subtitle: 'Karşıyaka, İzmir', lat: 38.455, lng: 27.095},
  {name: 'Foça', subtitle: 'İzmir, Türkiye', lat: 38.6704, lng: 26.7568},
  {name: 'Dikili', subtitle: 'İzmir, Türkiye', lat: 39.0725, lng: 26.8897},
  {name: 'Bergama', subtitle: 'İzmir, Türkiye', lat: 39.1211, lng: 27.1806},
  {name: 'Ayvalık', subtitle: 'Balıkesir, Türkiye', lat: 39.3193, lng: 26.693},
  {name: 'Cunda Adası', subtitle: 'Ayvalık, Balıkesir', lat: 39.3357, lng: 26.6549},
  {name: 'Akçay', subtitle: 'Edremit, Balıkesir', lat: 39.5831, lng: 26.9242},
  {name: 'Assos (Behramkale)', subtitle: 'Çanakkale, Türkiye', lat: 39.4906, lng: 26.3372},
  {name: 'Bozcaada', subtitle: 'Çanakkale, Türkiye', lat: 39.8351, lng: 26.0684},
  {name: 'Çanakkale', subtitle: 'Türkiye', lat: 40.1553, lng: 26.4142},
  {name: 'Didim', subtitle: 'Aydın, Türkiye', lat: 37.3756, lng: 27.2678},
  {name: 'Söke', subtitle: 'Aydın, Türkiye', lat: 37.7506, lng: 27.4094},
  {name: 'Bodrum', subtitle: 'Muğla, Türkiye', lat: 37.0344, lng: 27.4305},
  {name: 'Milas', subtitle: 'Muğla, Türkiye', lat: 37.3164, lng: 27.7839},
  {name: 'Akyaka', subtitle: 'Ula, Muğla', lat: 37.0543, lng: 28.3237},
  {name: 'Marmaris', subtitle: 'Muğla, Türkiye', lat: 36.855, lng: 28.2742},
  {name: 'Datça', subtitle: 'Muğla, Türkiye', lat: 36.7275, lng: 27.6869},
  {name: 'Köyceğiz', subtitle: 'Muğla, Türkiye', lat: 36.9689, lng: 28.6889},
  {name: 'Dalyan', subtitle: 'Ortaca, Muğla', lat: 36.834, lng: 28.6427},
  {name: 'Göcek', subtitle: 'Fethiye, Muğla', lat: 36.753, lng: 28.9403},
  {name: 'Fethiye', subtitle: 'Muğla, Türkiye', lat: 36.6217, lng: 29.1164},
  {name: 'Ölüdeniz', subtitle: 'Fethiye, Muğla', lat: 36.5494, lng: 29.1157},
  {name: 'Kalkan', subtitle: 'Kaş, Antalya', lat: 36.2651, lng: 29.412},
  {name: 'Kaş', subtitle: 'Antalya, Türkiye', lat: 36.2018, lng: 29.6377},
  {name: 'Demre', subtitle: 'Antalya, Türkiye', lat: 36.2444, lng: 29.985},
  {name: 'Finike', subtitle: 'Antalya, Türkiye', lat: 36.2953, lng: 30.1497},
  {name: 'Olimpos', subtitle: 'Kumluca, Antalya', lat: 36.3976, lng: 30.4706},
  {name: 'Çıralı', subtitle: 'Kemer, Antalya', lat: 36.4143, lng: 30.4754},
  {name: 'Kemer', subtitle: 'Antalya, Türkiye', lat: 36.5978, lng: 30.5605},
  {name: 'Side', subtitle: 'Manavgat, Antalya', lat: 36.7667, lng: 31.3889},
  {name: 'Manavgat', subtitle: 'Antalya, Türkiye', lat: 36.7867, lng: 31.4431},
  {name: 'Alanya', subtitle: 'Antalya, Türkiye', lat: 36.5438, lng: 31.9998},
  {name: 'Pamukkale', subtitle: 'Denizli, Türkiye', lat: 37.9204, lng: 29.1187},
  {name: 'Kapadokya (Göreme)', subtitle: 'Nevşehir, Türkiye', lat: 38.6431, lng: 34.8289},
  {name: 'Ürgüp', subtitle: 'Nevşehir, Türkiye', lat: 38.6317, lng: 34.9125},
  {name: 'Safranbolu', subtitle: 'Karabük, Türkiye', lat: 41.2508, lng: 32.6942},
  {name: 'Amasra', subtitle: 'Bartın, Türkiye', lat: 41.7491, lng: 32.3858},
  {name: 'Abant Gölü', subtitle: 'Bolu, Türkiye', lat: 40.6064, lng: 31.2785},
  {name: 'Sapanca', subtitle: 'Sakarya, Türkiye', lat: 40.6914, lng: 30.2672},
  {name: 'Şile', subtitle: 'İstanbul, Türkiye', lat: 41.1753, lng: 29.6122},
  {name: 'Ağva', subtitle: 'Şile, İstanbul', lat: 41.1369, lng: 29.8528},
  {name: 'Mudanya', subtitle: 'Bursa, Türkiye', lat: 40.3753, lng: 28.8822},
  {name: 'Uludağ', subtitle: 'Bursa, Türkiye', lat: 40.0706, lng: 29.2222},
  {name: 'Eğirdir', subtitle: 'Isparta, Türkiye', lat: 37.8736, lng: 30.8492},
  {name: 'Polatlı', subtitle: 'Ankara, Türkiye', lat: 39.5842, lng: 32.1472},
  {name: 'Beypazarı', subtitle: 'Ankara, Türkiye', lat: 40.1675, lng: 31.9211},
  {name: 'Silifke', subtitle: 'Mersin, Türkiye', lat: 36.3778, lng: 33.9344},
  {name: 'Tarsus', subtitle: 'Mersin, Türkiye', lat: 36.9167, lng: 34.895},
  {name: 'İskenderun', subtitle: 'Hatay, Türkiye', lat: 36.5872, lng: 36.1735},
  {name: 'Uzungöl', subtitle: 'Çaykara, Trabzon', lat: 40.6194, lng: 40.2944},
  {name: 'Ayder Yaylası', subtitle: 'Çamlıhemşin, Rize', lat: 40.9522, lng: 41.1044},

  // Kalan Türkiye İlleri
  {name: 'Adana', subtitle: 'Türkiye', lat: 37.0, lng: 35.3213},
  {name: 'Adıyaman', subtitle: 'Türkiye', lat: 37.7648, lng: 38.2786},
  {name: 'Afyonkarahisar', subtitle: 'Türkiye', lat: 38.7507, lng: 30.5567},
  {name: 'Ağrı', subtitle: 'Türkiye', lat: 39.7191, lng: 43.0503},
  {name: 'Aksaray', subtitle: 'Türkiye', lat: 38.3687, lng: 34.037},
  {name: 'Amasya', subtitle: 'Türkiye', lat: 40.6499, lng: 35.8353},
  {name: 'Ardahan', subtitle: 'Türkiye', lat: 41.1105, lng: 42.7022},
  {name: 'Artvin', subtitle: 'Türkiye', lat: 41.1828, lng: 41.8183},
  {name: 'Balıkesir', subtitle: 'Türkiye', lat: 39.6484, lng: 27.8826},
  {name: 'Bartın', subtitle: 'Türkiye', lat: 41.6344, lng: 32.3375},
  {name: 'Batman', subtitle: 'Türkiye', lat: 37.8812, lng: 41.1351},
  {name: 'Bayburt', subtitle: 'Türkiye', lat: 40.2552, lng: 40.2249},
  {name: 'Bilecik', subtitle: 'Türkiye', lat: 40.1419, lng: 29.9793},
  {name: 'Bingöl', subtitle: 'Türkiye', lat: 38.8854, lng: 40.498},
  {name: 'Bitlis', subtitle: 'Türkiye', lat: 38.4006, lng: 42.1095},
  {name: 'Bolu', subtitle: 'Türkiye', lat: 40.735, lng: 31.6061},
  {name: 'Burdur', subtitle: 'Türkiye', lat: 37.7203, lng: 30.2908},
  {name: 'Çankırı', subtitle: 'Türkiye', lat: 40.6013, lng: 33.6134},
  {name: 'Çorum', subtitle: 'Türkiye', lat: 40.5506, lng: 34.9556},
  {name: 'Denizli', subtitle: 'Türkiye', lat: 37.7765, lng: 29.0864},
  {name: 'Diyarbakır', subtitle: 'Türkiye', lat: 37.9144, lng: 40.2306},
  {name: 'Düzce', subtitle: 'Türkiye', lat: 40.8438, lng: 31.1565},
  {name: 'Edirne', subtitle: 'Türkiye', lat: 41.6818, lng: 26.5623},
  {name: 'Elazığ', subtitle: 'Türkiye', lat: 38.681, lng: 39.2264},
  {name: 'Erzincan', subtitle: 'Türkiye', lat: 39.75, lng: 39.5},
  {name: 'Erzurum', subtitle: 'Türkiye', lat: 39.9, lng: 41.27},
  {name: 'Eskişehir', subtitle: 'Türkiye', lat: 39.7767, lng: 30.5206},
  {name: 'Gaziantep', subtitle: 'Türkiye', lat: 37.0662, lng: 37.3833},
  {name: 'Giresun', subtitle: 'Türkiye', lat: 40.9128, lng: 38.3895},
  {name: 'Gümüşhane', subtitle: 'Türkiye', lat: 40.46, lng: 39.4814},
  {name: 'Hakkari', subtitle: 'Türkiye', lat: 37.5744, lng: 43.7408},
  {name: 'Hatay', subtitle: 'Türkiye', lat: 36.2023, lng: 36.1613},
  {name: 'Iğdır', subtitle: 'Türkiye', lat: 39.9196, lng: 44.045},
  {name: 'Isparta', subtitle: 'Türkiye', lat: 37.7648, lng: 30.5566},
  {name: 'Kahramanmaraş', subtitle: 'Türkiye', lat: 37.5858, lng: 36.9371},
  {name: 'Karabük', subtitle: 'Türkiye', lat: 41.2061, lng: 32.6204},
  {name: 'Karaman', subtitle: 'Türkiye', lat: 37.1759, lng: 33.2287},
  {name: 'Kars', subtitle: 'Türkiye', lat: 40.6167, lng: 43.1},
  {name: 'Kastamonu', subtitle: 'Türkiye', lat: 41.3887, lng: 33.7827},
  {name: 'Kayseri', subtitle: 'Türkiye', lat: 38.7312, lng: 35.4787},
  {name: 'Kırıkkale', subtitle: 'Türkiye', lat: 39.8468, lng: 33.5153},
  {name: 'Kırklareli', subtitle: 'Türkiye', lat: 41.7333, lng: 27.2167},
  {name: 'Kırşehir', subtitle: 'Türkiye', lat: 39.1425, lng: 34.1709},
  {name: 'Kilis', subtitle: 'Türkiye', lat: 36.7184, lng: 37.1212},
  {name: 'Kocaeli', subtitle: 'Türkiye', lat: 40.8533, lng: 29.8815},
  {name: 'Konya', subtitle: 'Türkiye', lat: 37.8667, lng: 32.4833},
  {name: 'Kütahya', subtitle: 'Türkiye', lat: 39.4167, lng: 29.9833},
  {name: 'Malatya', subtitle: 'Türkiye', lat: 38.3552, lng: 38.3095},
  {name: 'Manisa', subtitle: 'Türkiye', lat: 38.6191, lng: 27.4289},
  {name: 'Mardin', subtitle: 'Türkiye', lat: 37.3212, lng: 40.7245},
  {name: 'Mersin', subtitle: 'Türkiye', lat: 36.8, lng: 34.6333},
  {name: 'Muş', subtitle: 'Türkiye', lat: 38.7432, lng: 41.5064},
  {name: 'Nevşehir', subtitle: 'Türkiye', lat: 38.6939, lng: 34.6857},
  {name: 'Niğde', subtitle: 'Türkiye', lat: 37.9667, lng: 34.6833},
  {name: 'Ordu', subtitle: 'Türkiye', lat: 40.9839, lng: 37.8764},
  {name: 'Osmaniye', subtitle: 'Türkiye', lat: 37.0742, lng: 36.2478},
  {name: 'Rize', subtitle: 'Türkiye', lat: 41.0201, lng: 40.5234},
  {name: 'Sakarya', subtitle: 'Türkiye', lat: 40.7569, lng: 30.3783},
  {name: 'Samsun', subtitle: 'Türkiye', lat: 41.2867, lng: 36.33},
  {name: 'Siirt', subtitle: 'Türkiye', lat: 37.9333, lng: 41.95},
  {name: 'Sinop', subtitle: 'Türkiye', lat: 42.0231, lng: 35.1531},
  {name: 'Sivas', subtitle: 'Türkiye', lat: 39.7477, lng: 37.0179},
  {name: 'Şanlıurfa', subtitle: 'Türkiye', lat: 37.1591, lng: 38.7969},
  {name: 'Şırnak', subtitle: 'Türkiye', lat: 37.5164, lng: 42.4611},
  {name: 'Tekirdağ', subtitle: 'Türkiye', lat: 40.9833, lng: 27.5167},
  {name: 'Tokat', subtitle: 'Türkiye', lat: 40.3167, lng: 36.55},
  {name: 'Trabzon', subtitle: 'Türkiye', lat: 41.0015, lng: 39.7178},
  {name: 'Tunceli', subtitle: 'Türkiye', lat: 39.1079, lng: 39.5401},
  {name: 'Uşak', subtitle: 'Türkiye', lat: 38.6823, lng: 29.4082},
  {name: 'Van', subtitle: 'Türkiye', lat: 38.4891, lng: 43.4089},
  {name: 'Yalova', subtitle: 'Türkiye', lat: 40.65, lng: 29.2667},
  {name: 'Yozgat', subtitle: 'Türkiye', lat: 39.8181, lng: 34.8147},
  {name: 'Zonguldak', subtitle: 'Türkiye', lat: 41.4564, lng: 31.7987},
];

export function normalizeTurkish(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .trim();
}

export const STATIC_TURKISH_PLACES: PlaceSuggestion[] = STATIC_PLACE_ENTRIES.map(
  (entry, idx) => ({
    id: `static-${idx}`,
    name: entry.name,
    subtitle: entry.subtitle,
    fullLabel: `${entry.name}, ${entry.subtitle}`,
    location: {lat: entry.lat, lng: entry.lng},
  })
);

/**
 * Ağ isteği göndermeden yerel listede eşleşme arar (başlangıç eşleşmesine öncelik verir).
 */
export function filterStaticPlaces(query: string, limit = 8): PlaceSuggestion[] {
  const norm = normalizeTurkish(query);
  if (!norm) {
    return STATIC_TURKISH_PLACES.slice(0, limit);
  }

  const startsWith: PlaceSuggestion[] = [];
  const includes: PlaceSuggestion[] = [];

  for (const item of STATIC_TURKISH_PLACES) {
    const nameNorm = normalizeTurkish(item.name);
    const fullNorm = normalizeTurkish(item.fullLabel);
    if (nameNorm.startsWith(norm)) {
      startsWith.push(item);
    } else if (fullNorm.includes(norm)) {
      includes.push(item);
    }
  }

  return [...startsWith, ...includes].slice(0, limit);
}

/**
 * Rota çözümlenirken önce yerel koordinat listesini kontrol eder;
 * eşleşme varsa hiç dış API sorgusu atılmaz.
 */
export function findStaticPlaceLocation(query: string): LatLngPoint | null {
  const rawFirst = query.split(',')[0] ?? query;
  const normQuery = normalizeTurkish(query);
  const normFirst = normalizeTurkish(rawFirst);

  for (const item of STATIC_TURKISH_PLACES) {
    const nameNorm = normalizeTurkish(item.name);
    const fullNorm = normalizeTurkish(item.fullLabel);
    if (normQuery === fullNorm || normFirst === nameNorm) {
      return item.location;
    }
  }

  // Soft match: "İzmir, Türkiye" or "Efes" inside "Selçuk (Efes)"
  if (normFirst.length >= 3) {
    for (const item of STATIC_TURKISH_PLACES) {
      const nameNorm = normalizeTurkish(item.name);
      if (nameNorm.includes(normFirst)) {
        return item.location;
      }
    }
  }

  return null;
}
