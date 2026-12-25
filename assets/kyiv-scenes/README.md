# Daily Hub illustrative Kyiv views

Original ImageGen photographic illustrations of public Kyiv cityscapes, not documentary photography, live camera images, exact location claims, or measurements of snow depth. No remote image or tracking source is required.

The embedded scene manifest in index.html selects by the configured Kyiv weather city identity, the local month/time of the actual forecast, and WMO snowfall codes 71/73/75/77/85/86 (winter snow-day/night only). Winter has a third morning view; other seasons have day/night views. Rain, fog and other effects remain the existing actual weather condition/effects, independent of seasonal selection. No scene is chosen for stale/unknown weather, other cities, custom backgrounds, Classic or full-screen clocks.

Each scene has a 1024px-wide compact baseline JPEG (57–98KB) and a 1600px-wide variant (128–164KB). Only one chosen image is requested/decoded; legacy iOS always uses compact. The service worker caches each image after use rather than prefetching the set. No animation, timers, or third-party runtime calls are introduced.
