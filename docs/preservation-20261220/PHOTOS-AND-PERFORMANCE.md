# Evidence and performance

## Findings and changes

- The multipart parser emitted a limit event at equality. A valid-size file exactly 5,242,880 bytes could fail before image validation. The parser now stops one byte later, with the actual 5 MiB ceiling still enforced. The test accepts the boundary at the parser and rejects 5,242,881 bytes. Valid size alone does not establish a usable image.
- The PNG container check has its own CRC. The faster table calculation preserves its result. A PNG checksum failure can arise from corrupt source bytes. It is separate from transfer integrity and reuse detection. The specific two original photographs and original network response were unavailable. The exact cause of that incident remains unconfirmed.
- Web Crypto where available and Flutter compute SHA-256 on prepared files before final submission. The Edge handler compares those values with received buffers in overview, close-up, extras order before saving. A mismatch identifies the affected position. Older clients can omit the additive field. Existing container, image quality and normalized duplicate checks still apply. A client-supplied checksum detects mismatches and cannot establish authenticity.
- Multiple selected files keep their individual outcomes. A candidate's normalized server fingerprint is compared with accepted files. On a cache miss or an older server the existing batch check remains available. Web uses immutable File identities. Flutter scopes its path map to the draft. Replacing the contents of an existing path outside the app can make the candidate cache stale. The complete check on Continue and server recheck at submission remain authoritative.
- Web preflight and token-backed submission can retry once after a transient transport failure. Validation failures are not retried. A lost response can follow a successful commit. Reuse the same submission token, check report history and avoid a second independent submission. The isolated API tests covered failed allocation and a lost commit acknowledgement. No private files were purged.
- On Android the existing photo preparation path preserves acceptable originals, does not enlarge small photos and resizes oversized images within the eligible path. Changed the assertion to verify the usable short-side instruction. The existing crypto package 3.0.7 is now a direct dependency for streaming hashes. No version upgrade.
- The viewer reuses authorized images, supports fit, actual size, wheel, pinch, drag, arrows, previous/next, keyboard close and explicit answer selection. Opening an image does not itself choose an answer. No public evidence URL or new thumbnail bucket was introduced. The viewer still downloads the authorized image at the existing resolution. A distinct thumbnail service remains deferred.

## Effective limits

JPG, PNG and WebP. Shorter side at least 800 pixels, up to 6,000,000 processed pixels. A source up to 10 MiB can enter resizing when above 6 MP, subject to safe decode and aspect ratio. This does not allow an arbitrary 10 MiB file to be submitted. Each prepared file must fit 5 MiB and the combined set 12 MiB. Overview and close-up are required for the current workflow, with eight additional slots. Ten is a count ceiling. Ten files of 5 MiB each will fail. Quality thresholds remain in `supabase/functions/api/core/photo-quality-config.json`. No species recognition or scientific scoring rule was added.

The PHP session supplies short-lived proof. Web multipart requests go to the Edge API, avoiding the [Vercel Function body limit](https://vercel.com/docs/functions/limitations). Current bucket limits, request buffering, decode memory and [Edge resource limits](https://supabase.com/docs/guides/functions/limits) still apply. A higher [Storage global limit](https://supabase.com/docs/guides/storage/uploads/file-limits) does not change those constraints. A 30–50 MB request would require separate staging and load tests, private object ownership checks, an idempotent finalizer, bounded validation, and recovery tests. This release does not make that infrastructure change.

## Measurements

| Local comparison | Before | After | Scope |
|---|---:|---:|---|
| Candidate multipart file parts for ten sequential selections | 55 | 10 | Ran both web functions against equal-size controlled File objects, with a test transport returning distinct fingerprints. Same ten candidate requests. Excludes final validation and submission. |
| PNG cleanImage median | 34.87 ms | 3.64 ms | Node on this machine, clear.png 986,043 bytes, one warm-up then 11 calls per version. Identical serialized output. |
| Intended initial unread reads on PHP page with success | PHP plus immediate JS | PHP summary | Code path comparison. Focus, restored-page and optional channel reconciliation can also fetch. |
| Connected notification fallback period | 20 s | 90 s when enabled | Remains 20 s by default. No claim about live network savings. |

The local file-part reduction is about 82% for this selection pattern. Report JSON, transfers on Continue, final submission, response sizes, decoding and round-trip delay were excluded. No measured production latency, speedup across the whole site or end-to-end mobile throughput is claimed.
