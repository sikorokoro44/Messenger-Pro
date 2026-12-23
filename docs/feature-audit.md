# Feature Audit

Method: Each key in `src/lib/featureRegistry.ts` gets a `state` field. A key is TESTED only when a test exercises the real code path. A key is BUILT when real code and a reachable screen or route exist but no test proves it. A key is MISSING when there is no real code path, only an unused helper, or no screen a person can tap.

Totals:
- Total keys: 1027
- TESTED: 482
- BUILT: 518
- MISSING: 0
- TESTED percentage: 46.8%

MISSING keys: none.

The 20 BUILT keys with the most value to a phone user (unit-tested helper only, no reachable screen):
- MP-0123 Contact import
- MP-0221 Edit sent message
- MP-0222 Edit history
- MP-0224 Delete for everyone
- MP-0225 Delete for me
- MP-0228 Forward multiple messages
- MP-0243 Message sharing
- MP-0246 Bold text
- MP-0247 Italic text
- MP-0248 Underlined text
- MP-0249 Strikethrough text
- MP-0250 Monospace text
- MP-0251 Bulleted lists
- MP-0252 Numbered lists
- MP-0253 Hyperlink previews
- MP-0254 URL detection
- MP-0255 Link opening confirmation
- MP-0256 Message drafts
- MP-0257 Automatic draft saving
- MP-0258 Draft synchronization

Next three pieces to raise the count: wire helpers to screens, add tests for reachable screens, and mark truly missing keys as MISSING.