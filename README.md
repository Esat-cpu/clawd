# Clawd

![Clawd, yazı kutusunun yanında konuşma balonuyla](assets/screenshot.png)

Claude Code için küçük bir maskot modu. Claude Code'un turuncu piksel yaratığı Clawd, yazı kutusunun sağ yanında durur, göz kırpar, sağa sola bakar ve Claude çalışırken ayaklarını kıpırdatır. Arada bir konuşma balonunda laf atar: boştayken, bir iş bitince ya da bir şey ters gidince. 25 dakika boyunca hiçbir şey yazmazsan gözlerini kapatıp uyur, yazmaya başlayınca uyanır. Claude komut çalıştırırken klavyede yazar, dosya düzenlerken kâğıda kalemle yazar.

Resmî bir Anthropic ürünü değildir.

## Kurulum

Claude Code içinde:

```
/plugin install clawd --marketplace Esat-cpu/clawd
```

Terminalden:

```
claude plugin install clawd --marketplace Esat-cpu/clawd
```

## Kullanım

- `/clawd`: Clawd'u gizler ya da geri getirir.
- `/clawd panel`: Clawd'u yan panelde açar ya da paneli kapatır.
- `/clawd laflar`: Laf dosyasını yeniden okur, yerini ve durumunu gösterir.

## Laflar

Clawd'un söylediği her şey `~/.claude/clawd-laflar.txt` dosyasında durur. Dosya ilk açılışta varsayılan laflarla oluşturulur. İstediğin gibi düzenleyebilirsin. Kaydettikten sonra `/clawd laflar` yaz, Clawd yeni lafları okur. Yeni bir oturumda kendiliğinden okur.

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
- `[sabah]`: 06:00 ile 12:00 arası, seni o gün ilk gördüğünde buradan bir laf söyler (günde bir kez).
 Bir laf en fazla 60 karakter olabilir. Biçim bozulursa Clawd sana nerede bozulduğunu söyler ve düzeltene kadar birkaç yedek lafla idare eder.

Clawd, yazı kutusunun yanında Claude Code'un tam ekran düzeninde görünür.
