# 3D-visaren

Importera STL och GLB, placera objekt, redigera STL-material och exportera valt objekt eller hela scenen till GLB, glTF eller binär STL. All modellbearbetning sker lokalt i webbläsaren.

Scenens enhet är meter. Välj STL-enhet före import (standard mm) och vid STL-export. GLB/glTF använder meter. Exporten kan centreras horisontellt och placeras på marknivå utan att ändra originalscenen. STL saknar material och texturer. glTF-export bäddar in resurser i JSON-filen. Animationer exporteras inte.

Starta med en lokal HTTP-server eller GitHub Pages. Three.js 0.180.0 laddas från jsDelivr.

## Texturer

Välj ett STL-objekt och en PNG-, JPG- eller WebP-bild. Boxprojektion, planär projektion längs tre axlar och cylindrisk projektion runt lokal Y-axel skapar UV-koordinater. Upprepning, rotation och förskjutning kan ändras individuellt. Bilder över 4096 pixlar skalas ned. GLB/glTF bäddar in bilden; STL sparar inte texturer. Importerade GLB-material lämnas oförändrade.

Texturbildens bredd anges i millimeter (standard 100 mm) vid modellens ursprungliga storlek. Bildens höjd följer bildproportionerna. Boxprojektion använder lokala ytplan även på fasningar. Materialbyte bevarar färgtonen på texturerade objekt. Genomskinliga bildpartier läggs mot vit bakgrund.

Koordinatpilarna (flytt-, rotations- och skalhandtag) kan döljas med knappen Koordinatpilar utan att avmarkera objektet. Handtagen är inaktiva medan de är dolda.
