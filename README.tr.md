# Clawd

[English](README.md)

![Clawd, yazı kutusunun yanında konuşma balonuyla](assets/screenshot.png)

Claude Code için küçük bir maskot modu. Claude Code'un turuncu piksel yaratığı Clawd, yazı kutusunun sağ yanında durur. Göz kırpar, sağa sola bakar ve Claude çalışırken ayaklarını kıpırdatır. Arada bir konuşma balonunda laf atar: boştayken, bir iş bitince ya da bir şey ters gidince.

- **Uyur:** 25 dakika boyunca hiçbir şey yazmazsan gözlerini kapatıp uyur. Tek bir tuşa basınca uyanır.
- **Saati bilir:** gece geç saatte yatmanı söyler, sabah da günde bir kez günaydın der.
- **Claude'un ne yaptığını gösterir:** Claude komut çalıştırırken klavyede yazar, dosya düzenlerken kâğıda kalemle yazar.
- **Senin dilini konuşur:** sistemin Türkçeyse Türkçe, değilse İngilizce.
- **İstediğini söyler:** söylediği her şey düzenleyebileceğin düz bir metin dosyasında durur.

Resmî bir Anthropic ürünü değildir.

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

Clawd, yazı kutusunun yanında Claude Code'un tam ekran düzeninde görünür.

## Kullanım

- `/clawd`: Clawd'u gizler ya da geri getirir.
- `/clawd panel`: Clawd'u yan panelde açar ya da paneli kapatır.
- `/clawd laflar`: Laf dosyasını yeniden okur, yerini ve durumunu gösterir. (`/clawd quotes` da olur.)

## Laflar

Clawd'un söylediği her şey `~/.claude/clawd-laflar.txt` dosyasında durur. Dosya ilk açılışta birkaç hazır lafla oluşturulur. Bunları kendine göre değiştir: kendi esprilerini, projelerinin adlarını, Clawd'a ne söyletmek istiyorsan ekle. İstediğin gibi düzenleyebilirsin. Kaydettikten sonra `/clawd laflar` yaz, Clawd yeni lafları okur. Yeni bir oturumda kendiliğinden okur.

```
# '#' ile başlayan satırlar yorumdur
[boşta]
Özdevimsiz bekliyorum.

[mutlu]
Taamamdır!

[üzgün]
Haydaaaaaa...
```

`[boşta]`, `[mutlu]` ve `[üzgün]` bölümleri şart, her birinde en az bir laf bulunmalı. İki bölüm de isteğe bağlı:

- `[gece]`: 00:00 ile 06:00 arası, Clawd boştayken arada bir buradan söyler.
- `[sabah]`: 06:00 ile 12:00 arası, seni o gün ilk gördüğünde buradan bir laf söyler.

Bir laf en fazla 60 karakter olabilir. Biçim bozulursa Clawd sana nerede bozulduğunu söyler ve düzeltene kadar birkaç yedek lafla idare eder.

Sistemin Türkçe değilse dosya `~/.claude/clawd-quotes.txt` olur, laflar ve bölüm adları İngilizce gelir. Bölüm adları iki dosyada da iki dilde yazılabilir.

## Kaldırma

Terminalden:

```
claude plugin uninstall clawd@clawd
claude plugin marketplace remove clawd
rm -f ~/.claude/clawd-laflar.txt ~/.claude/clawd-quotes.txt
```

İlk satır mod'u ve oturumlar arasında hatırladığı tek şeyi (en son hangi gün günaydın dediğini) siler. İkinci satır mod'un kurulduğu kaynağı kaldırır. Üçüncü satır laf dosyanı siler. Belki geri dönersin diye bu dosyayı saklayabilirsin. Clawd geride başka hiçbir şey bırakmaz.
