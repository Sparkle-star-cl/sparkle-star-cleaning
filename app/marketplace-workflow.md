# Marketplace workflow
Owner selected automatic booking confirmation without routine administrator approval.

Direct booking: customer selects approved cleaner and available slot; cleaner accepts; server atomically validates availability and overlap and confirms. 

Cleaning request board: customer publishes service, approximate area, date/time, duration and task description. Approved cleaners may apply; customer selects one applicant; server atomically validates eligibility, availability, price and overlap, confirms one booking and closes remaining applications. No public exact address or contact details. Cleaner views own rate and earnings only; customer sees business tariff. No bidding on customer price.

Administrator retains approval of cleaner accounts, ability to suspend accounts, cancel/reassign bookings, moderate requests and resolve disputes, with audit trail and notifications. Reassignment requires replacement cleaner acceptance and customer notification. All payments through business Stripe flow after service. Existing introductory eligibility and business hours apply. Existing manual assignment remains available as administrative override.

Implementation pending: schema, transactional acceptance, role-filtered endpoints, request moderation, notifications, cancellation rules, UI and tests. Customer choice of applicant is proposed default; applications must clearly constitute willingness to accept the stated slot and earnings. No automatic confirmation until conflict checks pass.
