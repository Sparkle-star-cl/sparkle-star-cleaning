# Post-service payment workflow

Keep existing customer design; omit replacement kitchen image.

- No upfront charge. On authorised cleaner completion with required checklist, validate booking and final customer amount server-side; create or reuse a Stripe Checkout session in GBP and queue a payment-request email.
- Only assigned cleaner or administrator may mark completion. Cleaner responses must never include customer price or payment URL.
- Use existing Stripe account through server-side secrets, never committed credentials. Enable supported card and Apple Pay methods.
- Verify Stripe webhook signatures against raw request body. Match session, booking, currency and amount; mark paid only when payment_status is paid.
- Use durable unique booking/event keys and transactional outbox with retry and deduplication for payment requests and thank-you emails. Do not send thank-you on redirect or failed payment.
- Reuse previously approved thank-you copy after retrieving it; do not overwrite existing Stripe email settings without review.
- Keep customer charges restricted to customer and administrator; cleaner sees own earnings only.
- Test duplicate completion, duplicate webhook, failed payment, mismatched amount, unauthorised access and email retry in Stripe test mode before launch.

Status: requirements only; integration and deployment pending.
