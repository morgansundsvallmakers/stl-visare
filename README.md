# 3D-visaren

Importera STL och GLB, placera objekt, redigera STL-material och exportera valt objekt eller hela scenen till GLB, glTF eller binär STL. All modellbearbetning sker lokalt i webbläsaren.

Scenens enhet är meter. Välj STL-enhet före import (standard mm) och vid STL-export. GLB/glTF använder meter. Exporten kan centreras horisontellt och placeras på marknivå utan att ändra originalscenen. STL saknar material och texturer. glTF-export bäddar in resurser i JSON-filen. Animationer exporteras inte.

Starta med en lokal HTTP-server eller GitHub Pages. Three.js 0.180.0 laddas från jsDelivr.
