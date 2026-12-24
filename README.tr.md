# Clawd

[English](README.md)

![Clawd yazı kutusunun yanında: her araç için poz, mutlu, uykuda ve kesilince üzgün](assets/demo.gif)

Claude Code için küçük bir maskot modu. Claude Code'un turuncu piksel yaratığı Clawd, yazı kutusunun sağ yanında durur. Göz kırpar, sağa sola bakar ve Claude çalışırken ayaklarını kıpırdatır. Arada bir konuşma balonunda laf atar: boştayken, bir iş bitince ya da bir şey ters gidince.

- **Uyur:** 25 dakika boyunca hiçbir şey yazmazsan gözlerini kapatıp uyur. Tek bir tuşa basınca uyanır.
- **Saati bilir:** gece geç saatte yatmanı söyler, sabah da günde bir kez günaydın der.
- **Claude'un ne yaptığını gösterir:** Claude komut çalıştırırken klavyede yazar, dosya düzenlerken kalemle yazar, dosya okurken o da okur, web'de ararken etrafa bakınır.
- **Senin dilini konuşur:** sistemin Türkçeyse Türkçe, değilse İngilizce.
- **Senin elinde:** ne söyleyeceği, ne sıklıkla konuşacağı, ne zaman uyuyacağı: hepsi düzenleyebileceğin tek bir düz metin dosyasında durur.

Resmî bir Anthropic ürünü değildir: [Lisans](#lisans) bölümüne bak.

## Kurulum

Terminalden:

```
claude plugin install clawd --marketplace Esat-cpu/clawd
```

Ya da Claude Code içinde:

```
/plugin marketplace add Esat-cpu/clawd
/plugin install clawd@clawd
```

Clawd, yazı kutusunun yanında Claude Code'un tam ekran düzeninde görünür. Göremiyor musun? Claude Code'da `/tui fullscreen` yazıp bu düzeni aç.

## Kullanım

- `/clawd`: Clawd'u gizler ya da geri getirir.
- `/clawd panel`: Clawd'u yan panelde açar ya da paneli kapatır.
- `/clawd shutup`: Bütün konuşma balonlarını kapatır; Clawd hareket etmeye ve poz vermeye devam eder. Yeni oturumlarda da geçerlidir.
- `/clawd talk`: Balonları geri açar.
- `/clawd laflar`: Laf dosyasını yeniden okur, yerini ve durumunu gösterir. (`/clawd quotes` da olur.)
- `/clawd lang-tr` / `/clawd lang-en`: Sistemin dili ne olursa olsun laf dosyasını varsayılan Türkçe ya da İngilizce laflarla değiştirir. Önce şu anki dosyayı `clawd-quotes.txt.bak` olarak saklar.

## Laflar

Clawd'un söylediği her şey tek bir düz metin dosyasında durur: `~/.claude/clawd-quotes.txt`.

Kendine göre yap: kendi esprilerini, projelerinin adlarını, Clawd'a ne söyletmek istiyorsan ekle. Dosyayı kaydet, `/clawd laflar` yaz, Clawd yeni lafları hemen kullanmaya başlar.

Dosya Clawd ilk açıldığında, sistemin dilinde birkaç hazır lafla oluşturulur. Ondan sonra dosya senindir: sen `/clawd lang-tr` ya da `/clawd lang-en` yazmadıkça Clawd ona bir daha dokunmaz.

```
# '#' ile başlayan satırlar yorumdur
# [boşta]
[idle]
Özdevimsiz bekliyorum.

# [mutlu]
[happy]
Taamamdır!

# [üzgün]
[sad]
Haydaaaaaa...
```

`[idle]` (boşta), `[happy]` (mutlu) ve `[sad]` (üzgün) bölümleri şart, her birinde en az bir laf bulunmalı. İki bölüm de isteğe bağlı:

- `[night]` (gece): gece (ayarların başka demedikçe 00:00 ile 06:00 arası), Clawd boştayken arada bir buradan söyler.
- `[morning]` (sabah): sabah (06:00 ile 12:00 arası), seni o gün ilk gördüğünde buradan bir laf söyler.

Bir laf en fazla 60 karakter olabilir. Biçim bozulursa Clawd sana nerede bozulduğunu söyler ve düzeltene kadar birkaç yedek lafla idare eder.

Başlıkların üstündeki yorumlar Türkçe adları; istersen başlık olarak onları da yazabilirsin, örneğin `[idle]` yerine `[boşta]`.

## Ayarlar

Aynı dosyanın sonundaki `[settings]` (ayarlar) bölümü Clawd'un davranışını değiştirir. Her satır isteğe bağlı: birini silersen o ayar varsayılanına döner. Değerin arkasına `#` ile açıklama yazabilirsin.

```
[settings]
sleep = 25m              # ya da off
idle-every = 30s
bubble = 10s
night = 00:00-06:00      # ya da off; 22:00-06:00 gibi gece yarısını aşabilir
morning = 06:00-12:00    # ya da off
night-share = 50%
poses = on               # ya da off
timezone = system        # ya da Europe/Istanbul gibi bir saat dilimi
```

| Ayar | Ne yapar |
|---|---|
| `sleep` | Hiçbir şey yazmadığın ne kadar süre sonra Clawd'un uyuyacağı. `off`: hiç uyumaz. |
| `idle-every` | Clawd boştayken ne sıklıkla laf atacağı. |
| `bubble` | Konuşma balonunun ekranda ne kadar kalacağı. |
| `night` | `[night]` laflarının saatleri. `off`: hiç. |
| `morning` | Günde bir kezlik `[morning]` lafının saatleri. `off`: hiç. |
| `night-share` | Gece saatlerinde boşta laflarının ne kadarının `[night]`'tan geleceği (`%50` diye de yazılır). |
| `poses` | Claude çalışırken Clawd'un yaptıkları: klavye, kalem, okuma, arama. |
| `timezone` | Clawd'un baktığı saat. `system` bilgisayarınki; Claude Code başka yerdeki bir sunucuda çalışıyorsa saat dilimini yaz. |

Süreler `30s`, `25m` ya da `1h` gibi yazılır (`sn`, `dk`, `sa` da olur). `off` yerine `kapalı`, `on` yerine `açık` da yazabilirsin. Değiştirdikten sonra `/clawd laflar` yaz. Clawd'un anlamadığı bir ayar, bozuk bir laf gibi satırıyla birlikte bildirilir.

## Kaldırma

Terminalden:

```
claude plugin uninstall clawd@clawd
claude plugin marketplace remove clawd
rm -f ~/.claude/clawd-quotes.txt ~/.claude/clawd-quotes.txt.bak
```

Windows'ta son satırın yerine PowerShell'de şunu çalıştır:

```
Remove-Item "$env:USERPROFILE\.claude\clawd-quotes.txt", "$env:USERPROFILE\.claude\clawd-quotes.txt.bak" -ErrorAction SilentlyContinue
```

İlk satır mod'u ve oturumlar arasında hatırladığı tek şeyi (en son hangi gün günaydın dediğini) siler. İkinci satır mod'un kurulduğu kaynağı kaldırır. Üçüncü satır laf dosyanı ve yedeğini siler. Belki geri dönersin diye bunları saklayabilirsin. Clawd geride başka hiçbir şey bırakmaz.

## Lisans

Kod [MIT Lisansı](LICENSE) ile sunulur. Clawd karakteri ve görünüşü Anthropic'e aittir ve bu lisansa dahil değildir. Bu, Anthropic ile bağlantısı olmayan ve onun onayını taşımayan, resmî olmayan bir hayran projesidir.
