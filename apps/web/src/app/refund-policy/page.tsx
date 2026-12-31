import { LEGAL_ENTITY, LegalPage, SupportEmail } from "@/components/legal/legal-page";

export const metadata = { title: "Refund & cancellation policy · Nilaa AI" };

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund & cancellation policy"
      intro="Nilaa AI plans and credit top-ups are digital purchases that are added to your account straight away. All purchases are final: we do not give refunds once credits have been bought, except where a payment went wrong as described below."
    >
      <section>
        <h2>What you buy</h2>
        <ul>
          <li>
            <strong>Plans</strong> (Starter, Scholar, Exam Pro) are paid in advance for 1 month or 1
            year. Credits are added when you pay and then every 30 days while the plan is paid.
            Plans do not renew automatically.
          </li>
          <li>
            <strong>Top-ups</strong> add a fixed number of credits that last 90 days and are used
            after your plan credits.
          </li>
          <li>Prices are shown in Indian rupees (₹) at checkout and include any applicable taxes shown there.</li>
        </ul>
      </section>
      <section>
        <h2>No refunds once credits are bought</h2>
        <p>
          Because credits are delivered to your account immediately, all plan and top-up payments
          are non-refundable and non-transferable, whether or not the credits are used. Unused plan
          credits do not roll over to the next period, and top-up credits expire after 90 days.
        </p>
      </section>
      <section>
        <h2>When we do refund</h2>
        <ul>
          <li>
            <strong>Charged but no credits:</strong> if your payment was taken but the credits never
            reached your account, we will either add the credits or refund the full amount.
          </li>
          <li>
            <strong>Charged twice:</strong> if the same purchase was charged more than once, we
            refund the extra payment in full.
          </li>
        </ul>
        <p>
          Email <SupportEmail /> within 7 days of the payment with your account email and the
          Razorpay payment ID. Approved refunds go back to the original payment method through
          Razorpay, usually within 5–7 working days, depending on your bank.
        </p>
      </section>
      <section>
        <h2>Cancellation</h2>
        <p>
          There is nothing to cancel: plans do not renew automatically, so you are never charged
          again unless you choose to buy. If you stop using Nilaa AI, your current plan simply ends
          at the end of its paid period. You can delete your account at any time by emailing us.
        </p>
      </section>
      <section>
        <h2>Who we are</h2>
        <p>Nilaa AI is operated by {LEGAL_ENTITY} (USA). Payments in India are processed by Razorpay.</p>
      </section>
    </LegalPage>
  );
}
