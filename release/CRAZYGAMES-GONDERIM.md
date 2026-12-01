# Turbo Transform Racers — CrazyGames gönderim paketi (1 Aralık 2026)

Kaynak: docs.crazygames.com/requirements (Technical, Gameplay, Advertisement, Quality, Covers).

## Paket

| Dosya | Ne için |
|---|---|
| `turbo-transform-racers-crazygames.zip` | Yüklenecek build (`npm run build:crazygames` → `dist-crazygames/`; 24 MB açık, 142 dosya; `index.html` kökte, göreli yollar, CrazyGames SDK v3) |
| `crazygames/` | Kapaklar hazır (1920×1080, 800×1200, 800×800; Nano Banana Pro key art + oyun logosu). Tanıtım videoları hazır (16 sn, yatay 1920×1080 + dikey 1080×1620) |

Portal yeni sürümü klasör olarak istiyor (zip reddedilebilir): `dist-crazygames/` klasörünün içeriği yüklenir.

## Portalda seçilecekler

- **Progress Save:** "Data Module from the CrazyGames SDK". Kayıt, ayarlar, en iyi süreler ve hayalet kayıtları Data modülüne yazılıyor.
- **Yönelim (mobil):** yatay. Cihazlar: masaüstü + mobil + tablet.
- **Diller:** İngilizce (varsayılan) + Türkçe (SDK dili `tr` ise; `?lang=` ile zorlanabilir).
- **Kategori önerisi:** Driving / Racing. Etiketler: Car, 3D, Racing, Transform, Cartoon.

## Mağaza metni (İngilizce)

**Title:** Turbo Transform Racers

**Description:**
Race a car that never stays a car! Turn into a boat on the waves, a glider over the gaps and a wall climber on the cliffs in Sky Islands. Build your toy racer from spare parts as you speed through a Giant House, then smash through Neon City in the Chaos Cup. Win three cups in Bronze, Silver and Gold, beat each world's boss, collect 12 cars and style them with paints, rims, spoilers, neon, decals, trails and horns. Come back every day for login gifts, the Daily Challenge and new pilot levels.

**Controls:**
- Keyboard: W or Up to accelerate, S or Down to brake, A/D or Left/Right to steer, 1-2-3-4 to transform, Space for Shock in Chaos Cup, P or Esc to pause.
- Mobile/tablet: on-screen steering, gas, brake and transform buttons.

## Gereksinim denetimi

### Teknik
| Kural | Durum |
|---|---|
| İlk indirme ≤ 50 MB (mobil ana sayfa ≤ 20 MB) | ✅ ilk yarışa kadar ~3,6 MB varlık + ~3 MB kod |
| Toplam ≤ 250 MB, ≤ 1500 dosya | ✅ 24 MB, 142 dosya |
| Göreli yollar | ✅ |
| SDK: loadingStart/Stop, gameplayStart/Stop (üst üste iki kez asla) | ✅ testli |
| Mobil düzen SDK `device.type` ile | ✅ (SDK yoksa dokunma algılaması) |
| `muteAudio` | ✅ oyun içi ses ayarının önüne geçiyor |
| user-select none, touch-callout none, güvenli alan değişkenleri | ✅ |
| WebGL düşerse | ✅ bir kez düşük grafiğe geçip yeniden yükleniyor |

### Oynanış
| Kural | Durum |
|---|---|
| İngilizce, SDK diliyle seçim | ✅ tüm arayüz, HUD, pist yazıları, araba/mod/kupa adları |
| Yeni oyuncu doğrudan oyuna | ✅ ilk açılışta doğrudan ilk yarış ("Press any key to start") |
| 800×450 … 1920×1080 okunur metin | ✅ 800×450 ve 1280×720'de kontrol edildi |
| Tam ekran düğmesi / dış link yok | ✅ |
| PEGI 12 | ✅ şiddet yok (yıkım oyuncak/neon nesnelere) |

### Reklamlar
| Kural | Durum |
|---|---|
| Ara reklam yalnız sonuç ekranından sonraki yarışa geçerken | ✅ menüde, pause dönüşünde yok |
| Ödüllü izlenen geçişte ara reklam yok | ✅ |
| Reklam sırasında oyun ve ses durur, `adError`'da devam | ✅ ses yalnız reklam gerçekten başlayınca kesilir |
| Ödül yalnız tam izlemede, adblock/kapalı reklamda teklif yok | ✅ |
| Basic Launch'ta (reklam kapalı) takılma yok | ✅ SDK 4 sn'de yanıt vermezse oyun portalsız devam eder |

## Her gün dönme ve uzun oynama (bu sürümde yeni)

- **7 günlük giriş takvimi:** artan ödüller, 7. gün satın alınamayan iz/korna; gün kaçarsa 1. güne döner.
- **Pilot seviyesi:** 50 seviye, her seviyede ödül (altın, mod, iz, korna; 15/30/45/50'de araba).
- **Günün Meydan Okuması:** her gün tek yarış + kural (Podium Hunt / Coin Rush / Time Attack), 3 hedef, seri sayacı.
- **Araba ustalığı:** her arabada 5 kademe, her kademe o arabaya özel boya/neon (60 yeni mod).
- **Ana sayfa ipuçları:** alınacak ödüllerde kırmızı nokta, "sonraki adım" satırı.
- Önceden var olanlar: 3 günlük görev, 4 saatlik sandık, günün modu, 3 dünya × 3 kupa × 6 yarış (54 yarış), 12 araba.
- Ekonomi testli: yeni ödüller saatlik altını en fazla ~%28 artırıyor (`retentionEconomy.test.ts`).

## Yükleme

Yükleme kullanıcının onayıyla yapılır. Yöntem (diğer oyunlarda çalışan): `dist-crazygames/` yalnız developer.crazygames.com kökenine izin veren yerel sunucudan servis edilir, portalın klasör girişine dosyalar `webkitRelativePath` ile verilir; QA listesi ve onay kutuları kullanıcı onayıyla doldurulur.
