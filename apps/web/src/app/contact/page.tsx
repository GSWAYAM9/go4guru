import {
  INDIA_ADDRESS,
  LEGAL_ENTITY,
  LegalPage,
  SUPPORT_PHONE,
  SUPPORT_PHONE_HREF,
  SupportEmail,
} from "@/components/legal/legal-page";

export const metadata = { title: "Contact us · Nilaa AI" };

export default function ContactPage() {
  return (
    <LegalPage
      title="Contact us"
      intro={`Nilaa AI is an online learning service run by ${LEGAL_ENTITY} (USA). Write to us for help with your account, credits, payments or anything else.`}
    >
      <section>
        <h2>Support</h2>
        <ul>
          <li>
            Email: <SupportEmail />
          </li>
          <li>
            Phone: <a href={SUPPORT_PHONE_HREF}>{SUPPORT_PHONE}</a>
          </li>
          <li>Website: teacher.nilaaai.com</li>
          <li>We reply within 2 working days (Monday to Friday).</li>
        </ul>
      </section>
      <section>
        <h2>Payment questions</h2>
        <p>
          If money was taken from your account but your credits did not arrive, email us with the
          email address you use on Nilaa AI, the date, the amount and the Razorpay payment ID
          (it starts with <code>pay_</code> and is in the payment confirmation). See our{" "}
          <a href="/refund-policy">refund and cancellation policy</a>.
        </p>
      </section>
      <section>
        <h2>Address (India office)</h2>
        <address className="not-italic">
          {LEGAL_ENTITY}
          {INDIA_ADDRESS.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      </section>
      <section>
        <h2>Business</h2>
        <p>
          {LEGAL_ENTITY}, the company behind Nilaa AI and go4guru.com. For schools, partnerships
          and press, use the same email address.
        </p>
      </section>
    </LegalPage>
  );
}
