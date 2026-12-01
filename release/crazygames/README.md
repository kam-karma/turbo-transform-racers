# Turbo Transform Racers — CrazyGames kapakları (1 Aralık 2026)

| Dosya | Ölçü |
|---|---|
| `cover-landscape-1920x1080.png` | 16:9 — logo solda, aksiyon sağda |
| `cover-portrait-800x1200.png` | 2:3 — logo üstte, aksiyon altta |
| `cover-square-800x800.png` | 1:1 — logo üstte |
| `key-art/` (git dışı) | Yazısız 4K ana görseller (A/B testi ve yenileme için) |

- Görseller Google AI Studio'da Nano Banana Pro ile 4K üretildi (yazıyla tarif: sarı, tek pembe şeritli kahraman araba; kırmızı rakip tekne formunda, yeşil rakip paletli tırmanıcı formunda; uçan şeker adaları, yanardağ, şelaleler).
- Tek bakışta oyunun fikri: araba yarışırken kanat açıp uçuyor, tekneye dönüşüp suda gidiyor, paletlerle duvara tırmanıyor.
- Başlık oyunun kendi logosu (`public/ui/logo.png`), `tools/make_covers.py` ile yumuşak gölgeyle yerleştirildi; sol üst rozet alanı boş.
- Kural denetimi: kenarlık yok, eklenen tek yazı oyun adı, mağaza logosu / marka arması / "New-Play" yazısı yok.

## Tanıtım videoları (git dışı, release/crazygames/)

| Dosya | Ölçü | Süre / ağırlık |
|---|---|---|
| `preview-landscape-1920x1080.mp4` | 16:9 | 16,1 sn, 30 fps, sessiz, 28 MB |
| `preview-portrait-1080x1620.mp4` | 2:3 | 16,0 sn, 30 fps, sessiz, 21 MB |

Kapakla açılıyor (1 sn), yumuşak geçişle gerçek zamanlı oynanışa geçiyor (hızlandırma yok): başlangıç, tekneye dönüşüp suda gitme, planörle halkadan geçme, paletlerle rampaya tırmanma, Dev Ev, Neon Şehir. Arayüz, imleç ve siyah kare yok; yakındaki yarı saydam rakip hayaletleri kayıtta gizlendi. Dikey video gerçek 1080×1620 ekranda kaydedildi. Üretim: oyun kare kare ilerletilip (`window.__app`, sabit 1/60 sn adım) her kare tools/relay ile kaydedildi, `tools/make_video.py` ile birleştirildi (H.264 High, yuv420p, crf 21, +faststart).
