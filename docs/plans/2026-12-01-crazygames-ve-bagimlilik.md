# CrazyGames uyumu + her gün dönme / uzun oynama (2026-12-01)

Kullanıcının isteği: oyun CrazyGames'te yayınlanabilir olsun; oyuncular her gün girmek istesin, saatlerce oynasın.
Kaynak kurallar: docs.crazygames.com/requirements (Technical, Gameplay, Advertisement, Quality, Covers).
Çalışan örnek: `Fikir/istanbul-taksi/src/platform/*` (CrazyGames SDK v3, Data modülü, reklam kuralları, `build:crazygames`).

## Faz 1 (paralel, dosya sahipliği ayrık)

### A. CrazyGames platform katmanı — sahip: `src/platform/**`, `src/main.ts`, `vite.config.ts`, `index.html`, `package.json`, `src/meta/save.ts` (yalnız depolama arka ucu)
- `build:crazygames` / `dev:crazygames` (mode crazygames): CrazyGames SDK v3 script'i yalnız bu build'e, Poki script'i çıkar. Poki ve demo build'leri bozulmaz.
- `createAds`: CrazyGames SDK varsa onu kullanır (rewarded, midgame, gameplayStart/Stop, loadingStart/Stop, adStarted'da ses kesme, adError'da devam, adblock/adsDisabled'da ödüllü teklif hiç gösterilmez).
- Reklam kuralları (CrazyGames): midgame yalnız sonuç ekranından sonraki yarışa geçerken; pause'dan dönüşte, menü gezinmesinde yok; aynı geçişte ödüllü izlendiyse midgame yok; ödüllü teklif aktif yarış sırasında yok.
- Kayıt + ayarlar: SDK Data modülü (istanbul-taksi `kv.ts`/`storage.ts` gibi), yoksa localStorage.
- Dil: `setLocale(pickLocale(sdk locale ?? navigator.language, location.search))` — App kurulmadan önce.
- Cihaz türü: SDK `systemInfo.device.type` (yoksa mevcut isTouch). `muteAudio` ayarı. Güvenli alan değişkenleri.
- `body` user-select none (tüm önekler), tam ekran düğmesi ve dış link yok.

### B. Bağımlılık / elde tutma sistemleri — sahip: `src/meta/**` (save.ts hariç), `src/app/**`
Hepsi saf mantık + test + arayüz; yeni metinler `L('tr','en')` ile.
1. **7 günlük giriş takvimi** (seri): her gün artan ödül, 7. gün büyük ödül (nadir mod / iz), seri kaçarsa 1. güne döner. Ana sayfada açılışta kart.
2. **Pilot seviyesi (XP)**: her yarış XP (sıra, yıldız, altın, boss); 50 seviye; her seviye ödülü (altın, mod, iz, korna; belirli seviyelerde araba). Sonuç ekranında XP çubuğu + seviye atlama kutlaması; ana sayfada seviye rozeti ve "sonraki ödül".
3. **Günün Meydan Okuması**: tarih tohumlu tek yarış (açık pistlerden) + kural (ör. ayna+gece, sadece altın topla, zaman hedefi); 3 hedef → ödül; günlük seri sayacı. Ana sayfada kart.
4. **Araba ustalığı**: arabayla yarış bitirdikçe usta seviyesi (5 kademe); her kademe o arabaya özel boya/neon. Garajda gösterilir → 12 arabayı denemeye teşvik.
5. **Ana sayfa "ne yapsam" akışı**: bildirim noktaları (alınacak ödül, hazır sandık, bitmiş görev), sonraki hedef satırı.
6. Ekonomi dengesi: yeni ödüller mevcut altın ekonomisini şişirmesin (economy.ts değerleriyle hesap, test).

### C. İngilizce çeviri (A ve B'nin dokunmadığı yerler) — sahip: `src/kaos/**`, `src/kurgu/**`, `src/sim/**`, `src/modes/**`, `src/worlds/**`, `src/game/**`, `src/ui/**`
- Tüm oyuncuya görünen Türkçe metinler `L('tr','en')`; modül seviyesindeki sabit metinler fonksiyon/getter olur (L çalışma anında çağrılmalı).
- Canvas'a/dokuya yazılan metinler de çevrilir. Dev araçları (`src/dev/**`) çevrilmez.

## Faz 2
- **D. Kalan çeviri**: `src/app/**`, `src/meta/**` (B bittikten sonra).
- Entegrasyon, tarayıcıda İngilizce/Türkçe ve 800×450 mobil kontrol, `build:crazygames`, gönderim paketi `release/CRAZYGAMES-GONDERIM.md`, kapaklar (premium key art) ayrı adım.

## Kurallar
- TypeScript strict, testler yeşil (`npx vitest run`), `npm run build` geçmeli.
- Ajanlar commit atmaz; entegrasyonu ana oturum yapar.
