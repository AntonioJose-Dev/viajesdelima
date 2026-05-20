# Secuencias de frames (scroll-driven)

Cada acto usa **60 JPEG** + `manifest.json`. El scroll muestra un frame distinto según el porcentaje de avance.

```
assets/frames/
  act-1/manifest.json  frame-0001.jpg … frame-0060.jpg  (llegada al crucero)
  act-2/…              (vida a bordo)
  act-3/…              (destino)
```

Regenerar desde vídeo:

```powershell
.\scripts\extract-story-frames.ps1
```

Motor: `js/story-scrollytelling.js` — si existe manifest, modo **frames**; si no, fallback a scrub de vídeo.
