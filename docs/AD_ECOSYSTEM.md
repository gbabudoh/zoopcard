# Zoopcard Ad Revenue Ecosystem (`AdSLOT` + `AdRAIL`)

Zoopcard's monetization ecosystem is built on two complementary pipelines so **both the platform and Zoopcard creators** earn revenue without compromising the calm, intentional Card-Rail experience (`Open`, `Closed`, and `Circle` cards).

---

## 1. AdSLOT (Platform-Owned Advertising)

**Who uses it:** Businesses, brands, and agencies working directly with Zoopcard admins.

- **Placements:** Targeted across Zoopcard feeds and `OPEN`, `CLOSED`, and `CIRCLE` card views, with optional country targeting.
- **Creative Formats:** Text-only, **Image + Text**, or **Video + Text** (uploaded directly to S3/MinIO via `/api/uploads` or linked via URL).
- **Time Limits:** Presets for **1 week**, **2 weeks**, **4 weeks**, or **custom start/end dates**.
- **Payment-to-Activation Flow:**
  1. Admin creates an AdSLOT campaign in `/admin/adslot` (`DRAFT`).
  2. Admin generates a client payment link via **Stripe**, **Bachs (`bachs.io`)**, or **Flutterwave**.
  3. Once the client pays, the provider's signed webhook triggers `/api/webhooks/payments/[provider]`, marking the `AdOrder` as `PAID` and automatically moving the campaign to `ACTIVE` (or `SCHEDULED` if `startAt` is in the future).
  4. Campaigns automatically complete (`COMPLETED`) at `endAt`.
- **PIN-Gated Client Analytics Portal:**
  - Every AdSLOT campaign gets a unique shareable URL (`/adslot/report/[token]`) protected by a 6-digit PIN (hashed with `bcryptjs`).
  - Clients unlock their portal to inspect live impressions, clicks, CTR, daily breakdown, and country performance.

---

## 2. AdRAIL (Creator Monetization Ecosystem)

**Who uses it:** Zoopcard users and creators who want to earn revenue from their **followers, followings, and contributors** across their `Open`, `Closed`, and `Circle` rail responses.

- **How Creators Earn:**
  1. Connect a payout account in `/adrail` (**Stripe Connect ID**, **Bachs Account ID**, or **Flutterwave Subaccount ID**).
  2. Create an AdRAIL booking for an advertiser client (with text, image, or video creative and `1w`, `2w`, `4w`, or custom dates).
  3. Generate a client payment link (**Stripe**, **Bachs**, or **Flutterwave**) and send it to the advertiser.
  4. Once payment is confirmed by webhook, the ad activates automatically on the creator's rails.
- **Revenue & Commission Split:**
  - **Zoopcard Commission:** **35%** of gross ad spend + payment gateway fee (`platformFeeAmount`).
  - **Creator Net Payout:** **Remaining balance** (`creatorNetAmount` = `grossAmount - platformFeeAmount`), tracked in `CreatorPayout` and split automatically via Stripe Connect, Bachs Split Pay (`splits`), or Flutterwave Subaccounts.
- **Downloadable PDF Client Reports:**
  - Creators can download a formatted **PDF Analytics Report** (`/api/adrail/campaigns/[id]/pdf`) containing campaign rates, split summary, impressions, clicks, CTR, **country location**, and **day/time (UTC)** breakdowns to send directly to their advertiser clients.

---

## 3. Unified 3-Provider Payment Architecture

| Provider | Best For | Checkout / Link Endpoint | Split Mechanism (AdRAIL) | Webhook Verification |
| :--- | :--- | :--- | :--- | :--- |
| **Stripe** | Global cards, Apple/Google Pay | `POST /v1/checkout/sessions` | Stripe Connect (`application_fee_amount` + `transfer_data`) | `stripe-signature` HMAC-SHA256 |
| **Bachs** (`bachs.io`) | Multi-currency, cards, bank transfer, mobile money, USDT/USDC | `POST /v1/checkout-sessions` | Bachs Split Pay (`splits` array) | `X-Bachs-Signature` HMAC-SHA256 |
| **Flutterwave** | Africa & cross-border (NGN, GHS, KES, ZAR, USD, GBP) | `POST /v3/payments` | Subaccounts (`subaccounts` flat charge) | `verif-hash` header |

---

## 4. Folder & File Structure

```text
prisma/
  schema.prisma                                      # AdCampaign, AdOrder, AdMetricHourly, CreatorPayoutAccount, CreatorPayout

src/
  lib/
    ads/
      schedule.ts                                    # Duration presets (1w, 2w, 4w, custom)
      report-auth.ts                                 # Signed HttpOnly cookie auth for PIN-gated client portal
      pdf-report.ts                                  # Zero-dependency PDF 1.4 analytics report generator
    payments/
      types.ts                                       # Shared interfaces + calculateAdRailSplit (35% + fee)
      stripe.ts                                      # Stripe Checkout + Connect + webhook verification
      bachs.ts                                       # Bachs (bachs.io) Checkout + Split Pay + webhook verification
      flutterwave.ts                                 # Flutterwave Payment Links + Subaccounts + webhook verification
      index.ts                                       # Unified provider dispatcher

  app/
    admin/(console)/adslot/page.tsx                  # Admin AdSLOT Engine page
    adslot/report/[token]/page.tsx                   # Public PIN-gated client analytics portal
    adrail/page.tsx                                  # Creator AdRAIL Monetization Dashboard (Suspense-wrapped auth)
    guide/page.tsx                                   # User Guide (includes Ad Revenue Ecosystem benefits)

    api/
      ads/
        serve/route.ts                               # Eligible ACTIVE ad serving + auto-start/expiry
        track/route.ts                               # Impression & click tracking by country & UTC hour
      admin/adslot/campaigns/
        route.ts                                     # GET / POST AdSLOT campaigns
        [id]/route.ts                                # PATCH / DELETE AdSLOT campaign
        [id]/payment-link/route.ts                   # Generate Stripe/Bachs/Flutterwave link for AdSLOT
        [id]/pin/route.ts                            # Reset/generate 6-digit client portal PIN
      adslot/report/[token]/
        verify/route.ts                              # Verify client PIN & issue signed cookie
        metrics/route.ts                             # Fetch campaign metrics (country & daily breakdown)
      adrail/
        payout-account/route.ts                      # GET / POST creator payout accounts
        campaigns/
          route.ts                                   # GET / POST AdRAIL bookings
          [id]/payment-link/route.ts                 # Generate split payment link (35% + fee)
          [id]/pdf/route.ts                          # Stream downloadable PDF analytics report
      webhooks/payments/[provider]/route.ts          # Unified Stripe / Bachs / Flutterwave webhook handler

  components/
    admin/AdSlotConsole.tsx                          # Admin AdSLOT management UI
    ads/AdRailDashboard.tsx                          # Creator AdRAIL dashboard UI
    ads/AdMediaUploader.tsx                          # Presigned S3/MinIO image & video uploader
    layout/Sidebar.tsx                               # User sidebar (includes AdRAIL link)
```
