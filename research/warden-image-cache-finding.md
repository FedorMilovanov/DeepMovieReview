# WARDEN: cached Next Image bypass of the stills off switch

**Target:** PR #160 exact head `1cac012b6bd7633626d1e788dd6318a3a4cc57f5`; Next 16.4.5; Node 24.23.0 / npm 11.21.3. All tests were local against a disposable codeload checkout, not a deployed site. The still was already in the public repository; this result does not determine its rights status or make any claim about a deployed CDN.

## Result

The direct `/film-stills/[file]` endpoint honors `DMR_FILM_STILLS_ENABLED=false` and returns `404` with `private, no-cache, no-store`. However, Next's public `/_next/image` optimizer accepts that endpoint as a source, optimizes it when stills are enabled, and caches the output with `Cache-Control: public, max-age=14400, must-revalidate`. The warmed optimizer entry is then served even after the stills switch is turned off, including after a production rebuild **and** server restart with the switch false.

### Controlled reproduction

1. Clean-install exact head and build with `DMR_PREVIEW_CONTENT_ENABLED=true DMR_FILM_STILLS_ENABLED=true`. Start Next with both true. Request `/film-stills/truman-light-210.jpg`: **200**. Request `/_next/image?url=%2Ffilm-stills%2Ftruman-light-210.jpg&w=640&q=75`: **200**, 29,132 bytes, `X-Nextjs-Cache: MISS`, `Cache-Control: public, max-age=14400, must-revalidate`; a second request is **HIT**. The test needs only response status, size and headers, not image contents.
2. Stop the server. With the **same checkout and existing `.next/cache/images`**, build with `DMR_PREVIEW_CONTENT_ENABLED=false DMR_FILM_STILLS_ENABLED=false` and start with both false. The build succeeds and retains the one warmed image-cache file. Direct `/film-stills/truman-light-210.jpg`: **404**. The same warmed optimizer URL: **200**, 29,132 bytes, `X-Nextjs-Cache: HIT`, same public cache header. An uncached width (`w=750`) returns **404**.
3. Stop the server, remove only the disposable checkout's `.next/cache/images`, and restart with both flags false. Both the direct still and the previously warmed `w=640` optimizer URL return **404**. This negative control ties the behavior to the persisted optimizer cache.
4. In a separate **temporary-only mutation**, warm the same optimizer cache again, then add `images.localPatterns` allowing only `/art/**` and `/_next/static/media/**`, rebuild with both flags false and start. Despite the warm on-disk cache, the still optimizer URL returns **400**; a positive control `/_next/image?url=%2Fart%2Fhero-master.jpg&w=640&q=75` returns **200**. This narrow allowlist is a proof of mechanism, **not** a ready production patch: it was not checked against the project's complete image inventory.

The original route is designed to keep rights decisions separate from publication; this bypass matters only if an optimized still was previously cached and that cache or an intermediary response persists across revocation. A clean image cache did not reproduce it. Public cache headers make intermediary retention a risk, but no real CDN or browser cache was tested.

## Suggested disposition

Treat revocation as an end-to-end image-delivery boundary: block optimizer requests targeting protected stills **before** cached optimizer responses are served, or use another verified server-side design; changing `<Image unoptimized>` markup alone does not prevent a direct caller invoking `/_next/image`. Inventory all legitimate image paths and add controls for cached and uncached requests, true-to-false switch, rebuild/restart, public response headers and CDN invalidation as applicable. Previously cached optimizer assets may require purging at every relevant cache layer; configuration alone cannot revoke bytes already delivered. Coordinate the production decision with the designated security/rights owner.

## Related local controls

On the preview-enabled build served with runtime preview false, both the project's nine-route HTML witness and a focused RSC request set showed no draft title markers on the root/index or protected draft routes. RSC requests without a cache-buster first returned Next's 307 redirect; after following it, some protected routes returned HTTP 200 with `NEXT_HTTP_ERROR_FALLBACK;404` and the not-found boundary. Requested slugs appeared in router state and are not evidence of draft content. Direct still URLs returned 404 with stills off even with preview on; the JPG and AVIF positive controls returned 200 when stills were on. Four encoded traversal variants returned 404. This is limited route/marker coverage, not a full application or CDN security audit.
