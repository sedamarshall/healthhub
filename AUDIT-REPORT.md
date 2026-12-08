# Health Hub Chemist: production audit (December 2026)

**Scope:** storefront, admin dashboard, security, performance, database, code quality and tests.

**How the audit ran:**
- Three independent read-only reviews (security, performance/database, dead code and dependencies).
- Hands-on testing in the browser.
- Fixes made in stages, each followed by a type check, lint and production build.

**Result:** no Critical or High issues remain. Every fix below was verified. Nothing was redesigned, no features were removed, and the tech stack is unchanged.

---

## 1. Security issues found and fixed

| Severity | Issue | Fix | Files |
|---|---|---|---|
| Medium | A payment arriving **after staff cancelled** the order reopened it, took stock and emailed "paid" | Only an order still awaiting payment moves to Processing. Late payments are recorded, the order is left cancelled, a refund note is added and staff are emailed | `src/lib/orders.ts`, `src/lib/notify.ts`, `src/lib/mail.ts` |
| Medium | A customer **paying twice** (two iPay tabs) was silently ignored | The second payment is recorded and flagged ("Paid twice: refund"), and staff are emailed | same |
| Medium | **Pharmacists could "Mark as paid"** with no money received (moves the order on, deducts stock) | Admin only, and the panel is hidden for pharmacists | `src/app/admin/actions.ts`, `src/app/admin/orders/[id]/page.tsx` |
| Medium | **Search could be used to overload the site**: unlimited requests, up to 2,000 rows per page view, and single letters scanned the whole catalogue | Rate limits on the search window (90/min) and results page (40/min), single-letter words ignored, ranking capped at 1,000 rows, plus a Cloudflare rule in DEPLOY.md | `src/app/api/search/route.ts`, `src/app/(shop)/search/page.tsx`, `src/lib/catalog.ts`, `DEPLOY.md` |
| Low | `/search?q=a&q=b` crashed the page (server error) | The first value is used | `src/app/(shop)/search/page.tsx` |
| Low | Quick view revealed **exact stock levels** (scrapeable by competitors) | Only "Only N left" when 5 or fewer, as on the product page | `src/app/api/products/[slug]/quick-view/route.ts` |
| Low | Refund status could be flipped backwards (paid → rejected), freeing the amount for a second refund | Forward-only: pending → approved/rejected, approved → refunded | `src/app/admin/actions-more.ts` |
| Low | Rate limits could be beaten by firing requests at the same moment | Count and record in one transaction | `src/lib/ratelimit.ts` |
| Low | Anyone could change their account email without the password; a typed email could earn "Verified purchase" | Changing email requires the current password; "verified" is matched by the signed-in account only | `src/app/actions/account.ts`, `src/components/AccountForms.tsx`, `src/app/actions/reviews.ts` |
| Low | Feedback could be attached to someone else's order | Only your own order (signed in), or a guest order with the same email | `src/app/actions/messages.ts` |
| Low | Junk calls to the iPay return URL could mark payments failed | Only iPay's explicit failed / short / used answers fail a payment, and the URL is rate-limited | `src/app/api/ipay/callback/route.ts` |
| Low | "Pay with iPay" could be clicked endlessly, creating payment references | 8 attempts per order and 20 per connection in 30 minutes | `src/app/actions/pay.ts` |
| Low | Two simultaneous "Cancel" clicks could restock twice | The status changes only if it is still what the admin saw; restocking is one transaction | `src/app/admin/actions.ts`, `src/lib/orders.ts` |
| Low | A legacy redirect row could send visitors off-site | Same-site paths only | `src/app/api/legacy/route.ts` |
| Cleanup | Two unused server actions (`setUserRole`, `setProductStatus`) were still callable endpoints | Removed | `src/app/admin/actions.ts` |

**Confirmed solid, no change needed:**
- **Authorisation:** every admin action checks the role server-side.
- **Prices:** totals and coupons are recalculated on the server, never trusted from the browser.
- **Private data:** order pages need the access token or the owning account.
- **Uploads:** file types are checked by content.
- **No SQL injection:** the only raw query is a fixed, parameter-free statement.
- **HTML:** all user HTML is sanitised before display.
- **Errors:** no secrets in logs or error messages.

## 2. UI / UX bugs fixed

Checked on **28 pages × 3 screen widths** (phone 375 px, tablet 768 px, laptop 1280 px): 84 combinations, testing for sideways overflow and broken images.

| Bug | Fix | Files |
|---|---|---|
| All admin **Settings** pages scrolled sideways on phones (the tab bar didn't fit) | The tab bar scrolls on its own | `src/app/admin/ui/kit.tsx` |
| Email Settings and Payment API cards overflowed on phones | Long values truncate inside the card | `src/app/admin/settings/[tab]/page.tsx` |
| "Last updated" appeared under every section of About, Privacy and Terms | Shown once, with the latest date; empty pages get a message | `src/app/(shop)/[page]/page.tsx` |
| Settings tab and menu said "Maintains" | "Maintenance" | `settings/[tab]/page.tsx`, `AdminShell.tsx` |
| The track-order "Log in" link reloaded the whole site | Instant navigation (`Link`) | `src/app/(shop)/track-order/page.tsx` |
| Quick view returned focus to the wrong place after closing | Focus goes back to the button that opened it | `src/components/QuickView.tsx` |
| Two overlays open at once (e.g. a confirm dialog over a side panel) could leave the page unable to scroll | One shared, counted scroll lock | `src/lib/scroll-lock.ts` + 4 overlays |

## 3. Performance improvements

| Change | Effect | Files |
|---|---|---|
| **Product cards load only the fields they show** (previously every column, including the full description HTML) | Listings, search, home-page cache and product-tab data are several times smaller per product | `src/lib/catalog.ts` (`cardSelect`) + 5 pages |
| **31 database indexes** added. Order items had *no* index at all, so every order lookup scanned the whole table | Faster order pages, account history, dashboard and reports | `prisma/schema.prisma` (additive only) |
| **Category pictures: 1 query instead of ~180** (and 1 instead of 12 on the home page) | 180 categories in 134 ms | `src/lib/catalog.ts` (`categoryCoverImages`), `src/app/(shop)/page.tsx` |
| The search window ranks on 8 columns, then loads full cards for the top 30 only | Much less data per keystroke | `src/app/api/search/route.ts` |
| The product page shares one query between its title and body, and no longer re-reads the user | 2 fewer queries per product view | `src/app/(shop)/p/[slug]/page.tsx` |
| The admin dashboard no longer counts all orders twice | 1 fewer query per dashboard load | `src/app/admin/page.tsx` |
| Wishlist buttons share one store (was about 120 storage reads and 240 listeners on the home page) | Less work on every page with product cards | `src/components/Wishlist.tsx` |
| Images are preloaded only at the top of category and search pages (the home page used to preload about 9) | Faster first paint, less wasted data on phones | `src/components/ProductCard.tsx` |
| Hero slider and search hint pause in background tabs and for reduced-motion users | No background CPU use | `HeroSlider.tsx`, `SearchBox.tsx` |
| Figtree loaded as one variable font file instead of 5 weights | 4 fewer font downloads | `src/app/layout.tsx` |
| **Reduced motion:** one global rule switches animations and transitions to near-instant for visitors who ask their device for less motion | Accessibility | `src/app/globals.css` |
| Fewer writes: payment-failed and restock are now single transactions | Consistency | `src/lib/orders.ts` |

## 4. Code and dependencies removed or cleaned

- **Unused code removed:** 17 admin icons, 4 reference icons, `PageTitle`, `Panel`, `UserIcon`, `ClockIcon`, `WishlistCount`, `DELIVERY_SLOTS`, a pointless chevron re-export, and 2 dead server actions.
- **Imports:** 22 unused imports in the admin shell.
- **Dead CSS:** `.btn-soft` (light and dark) and the unused marquee animation.
- **Duplicated price formatting:** three copies now use the shared `kes()` formatter.
- **Result:** the strict compiler check (`--noUnusedLocals --noUnusedParameters`) now reports **0** issues.
- **Debug code:** no stray debug logging was found. The remaining server logs are intentional (mail not configured, mail errors, notification errors, dev-only reset link).
- **Dependencies:** all are used and none were removed.
  - Added as dev-only (never shipped to the live site): `eslint`, `eslint-config-next`, `@eslint/eslintrc`, and `sharp` (it was already used by the image script but not declared).
  - Patch updates: `jose`, `postcss`, `@types/node`, `@types/react`.

## 5. Tests and checks (all passing on the final build)

| Check | Result |
|---|---|
| `npm run typecheck` | 0 errors |
| `npm run lint` | 0 errors, 0 warnings. ESLint was **not installed before**, so lint previously checked nothing |
| `npm run build` | Passes (the only warnings are jose's harmless Edge notices) |
| `npm test` (new) | **13/13**: redirect safety, session tokens (forged, tampered, foreign key), staff session length, upload type sniffing, sale prices and dates, stock rules, KES formatting, phone numbers, search filtering and ranking, scroll lock |
| `npm run test:e2e` (new) | **14/14**: page loads, 404s, guests blocked from admin/account/exports/prescriptions, forged/stale/demoted sessions refused, admin pages work, security headers, search abuse, public APIs hide private fields, forged links and payment callbacks refused. **Payments:** normal, repeated callback, short payment, paid after cancel, paid twice, failure, restock. Test data cleans itself up |
| UI sweep | 84 page × screen combinations, with no sideways scrolling and no broken images after the fixes |

## 6. Still open (not fixed, with reasons)

1. **`npm audit`: 7 advisories, all in the PostCSS copy bundled inside Next.js 15.**
   - They affect CSS processing at **build time** only, on our own CSS files, so visitors cannot exploit them on the live site.
   - The only fix is upgrading to Next.js 16, a major version. Do it after launch, with a full re-test.
2. **React hydration warning (#418)** appeared a few times during the bulk sweep (pages loaded in hidden frames). It **did not reproduce** on any direct page load, in production or development.
   - It is harmless to visitors (React re-renders that part).
   - Worth watching in the browser console after launch.
3. **CSP allows inline scripts.** Next.js needs them unless every page gets a per-request code (a nonce), which is a larger change that would also stop page caching.
   - Everything else is locked down: outside scripts, plugins, framing, `<base>` and form targets.
4. **The admin dashboard's sales charts** add up paid orders in code rather than in SQL. That is fine at the current order volume; revisit above about 10,000 orders a year.
5. **Shop pages are rendered fresh on every request**, because the header reads the cart and session cookies. That is fast at this traffic level. A later step is to move the header's account and cart pieces into client components so pages can be cached.
6. **iPay:** confirm with a small live payment that the amount iPay sends back (`mc`) is covered by its IPN check, as noted in the security review.

## 7. Before deploying

1. Deploy as usual (`bash scripts/deploy.sh`). It backs up the database, then `prisma db push` adds the **31 indexes and nothing else**, then it builds.
2. Do the server-side steps in **DEPLOY.md section 8** if they aren't done yet:
   - Nginx rules for private files: the most important step.
   - Cloudflare-only firewall.
   - Cloudflare rate-limit rules, now including `/search`.
   - Turnstile keys.
3. After deploying, run a quick check:
   1. Place one test order and pay a small amount with the real iPay keys.
   2. Mark it shipped and then delivered.
   3. Check that the emails arrive.
   4. Delete the test order.

---

# Final pre-launch audit (8 December 2026)

Two independent code reviews (shop and admin), then fixes, a production build, the full test suites, a 45-page browser sweep (phone/tablet/laptop) and timing.

## Bugs fixed

**Shop**
| Bug | Fix |
|---|---|
| A coupon that stopped applying (min spend, expired, used up) got stuck in the cart and blocked checkout for 7 days | Cart shows **Remove** for it; checkout removes it and asks the customer to check the new total |
| Every add-to-cart cleared the site-wide caches (home page, menus, settings) for every visitor | Cart actions no longer clear caches; the page refreshes itself |
| Server timezone (UTC on most VPS) shifted sale/coupon times, order dates and monthly reports by 3 hours | The app runs in Africa/Nairobi time itself (`src/instrumentation.ts`) |
| Free-delivery banner ignored the coupon discount and showed "Free over KES 0" when switched off | Uses the discounted total; hidden when free delivery is off |
| A coupon worth more than the order made a KES 0 order iPay can't take | Refused with a clear message |
| Logging out left the cart and coupon for the next person on a shared device | Cleared on logout; signing in only takes over an anonymous cart |
| Cart allowed a quantity above current stock until the last checkout step | Flagged on the cart page |
| `?sort=constructor`, `?page=1e400`, odd old OpenCart links → error page | Fall back safely |
| "On sale" home rail showed ended or future sales | Only running sales |
| Sign-in redirect dropped the query string (e.g. the "link my orders" email) | Kept |
| Checkout errors sent the typed password back to the browser | Never returned |
| No friendly error page | Added shop and last-resort error pages |
| Forms (login, register, contact, account, reviews, all admin forms) wiped everything typed after an error | Values are kept |

**Admin**
| Bug | Fix |
|---|---|
| Refunds could never be approved, paid or rejected (status name mismatch) | Fixed |
| Approving a prescription on a cancelled order reopened it and told the customer to pay | Cancelling closes the prescription; approval needs an order still waiting |
| Brand/tag differing only in case crashed the product save (and could leave a product with no tags) | Existing brand/tag reused; clear message in brand/tag editors |
| Saving a product overwrote stock sold while the form was open | Only the change typed in the stock box is applied |
| Cancelled orders counted as sales on the dashboard, reports, exports and customer totals | Excluded |
| Restocking a cancelled order left the product "out of stock" | Becomes buyable again |
| A category could be moved inside its own sub-category (both disappeared) | Refused |
| Empty stock box set stock to 0 | Ignored |
| Double-clicked deletes showed an error page | Safe |
| Too many large photos at once crashed the save | Clear message before uploading |
| Maintenance "back at" time never reopened the shop | Reopens automatically |
| Flash-sale SKUs typed in a different case were "unknown" | Matched |
| Category list pagination could repeat/skip rows; review moderation didn't refresh cached ratings; CSV guard missed tab/CR | Fixed |

## Speed
- Production build: pages answer in **0.07–0.3 s** (home 0.3–0.5 s); compressed HTML 50–150 KB; page JavaScript 103–129 KB.
- Product images: all WebP, ~26 KB average. Image sizes capped at 1920 px (were up to 3840 px), so pages are lighter and the server no longer makes oversized copies.
- Cart and search no longer load product descriptions they don't show.

## Checks
Types 0 errors · lint 0 · build OK · unit **14/14** · end-to-end **14/14** · browser sweep 45/45 with no overflow, broken images or errors.

## Known, not changed today
- Flash sales replace a product's own discount while they run (restoring it needs a schema change).
- Partial refunds aren't subtracted from sales totals (cancelled orders are).
- Admin top-products report and dashboard charts add up in code; fine at current volume.
