import Link from "next/link";
import { LEGAL_ENTITY, LegalPage, SupportEmail } from "@/components/legal/legal-page";

export const metadata = { title: "Terms & conditions · Nilaa AI" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & conditions"
      intro={`These terms apply when you use Nilaa AI at teacher.nilaaai.com, a service of ${LEGAL_ENTITY} ("we", "us"). By creating an account or buying credits you agree to them.`}
    >
      <section>
        <h2>The service</h2>
        <p>
          Nilaa AI is an online learning platform for school students (Classes 6–12, CBSE, JEE,
          NEET, SAT and ACT preparation). It offers an AI teacher with a whiteboard, an AI tutor,
          homework feedback, practice questions, tests and revision tools. It is an independent
          service and is not endorsed by or affiliated with NCERT, CBSE, NTA, College Board or ACT.
        </p>
      </section>
      <section>
        <h2>Accounts</h2>
        <ul>
          <li>Give accurate details and keep your password private. You are responsible for activity on your account.</li>
          <li>
            Students under 18 should use Nilaa AI with the knowledge and consent of a parent or
            guardian, who is responsible for purchases made for them.
          </li>
          <li>We may suspend accounts that break these terms or misuse the service.</li>
        </ul>
      </section>
      <section>
        <h2>Credits, plans and payments</h2>
        <ul>
          <li>
            Lessons, doubts, practice sets and tests use credits. The cost of each action is shown on
            the <Link href="/credits">Credits</Link> page and on our homepage.
          </li>
          <li>
            Plans are paid in advance for 1 month or 1 year and do not renew automatically. Top-up
            credits last 90 days. Unused plan credits do not roll over.
          </li>
          <li>Payments are processed securely by Razorpay; we never see or store your card or UPI details.</li>
          <li>
            All purchases are final. See the <Link href="/refund-policy">refund and cancellation policy</Link>.
          </li>
          <li>We may change prices for future purchases; this never affects credits you already bought.</li>
        </ul>
      </section>
      <section>
        <h2>AI-generated content</h2>
        <p>
          Explanations, hints and feedback are produced with AI and checked where we can, but they
          can still contain mistakes. Use them to learn, check important answers with your
          textbook or teacher, and do not rely on them as the only source for exams. Practice
          questions written with AI help are never presented as previous-year exam papers.
        </p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not share your account, resell credits, or try to break or overload the service.</li>
          <li>Do not upload content that is unlawful, harmful, or that you do not have the right to share.</li>
          <li>Do not use the service to cheat in exams where outside help is not allowed.</li>
        </ul>
      </section>
      <section>
        <h2>Our content</h2>
        <p>
          The website, lessons, questions and software belong to {LEGAL_ENTITY} or its licensors.
          You may use them for your own learning only. Homework and other content you upload stays
          yours; you allow us to process it to give you feedback.
        </p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>
          The service is provided as it is. To the extent the law allows, we are not liable for
          indirect losses, and our total liability for any claim is limited to the amount you paid
          us in the 3 months before it. Nothing here limits rights you have under consumer law.
        </p>
      </section>
      <section>
        <h2>Changes and contact</h2>
        <p>
          We may update these terms and will show the new date at the top of this page. Questions:{" "}
          <SupportEmail />.
        </p>
      </section>
    </LegalPage>
  );
}
