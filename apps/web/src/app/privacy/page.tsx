import { LEGAL_ENTITY, LegalPage, SupportEmail } from "@/components/legal/legal-page";

export const metadata = { title: "Privacy policy · Nilaa AI" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={`This policy explains what information Nilaa AI (operated by ${LEGAL_ENTITY}) collects, why, and the choices you have.`}
    >
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account details:</strong> name, email address and password (stored hashed), or your Google sign-in.</li>
          <li><strong>Learning profile:</strong> class, board, subjects, exam goals, and school and city if you enter them.</li>
          <li>
            <strong>What you do on Nilaa AI:</strong> lessons watched, questions answered, tutor
            chats, homework you upload, test results and credit use.
          </li>
          <li>
            <strong>Payments:</strong> the plan or top-up you bought, the amount, and Razorpay&apos;s
            order and payment IDs. Card, UPI and bank details are handled by Razorpay and never reach us.
          </li>
          <li><strong>Technical data:</strong> basic logs such as browser type and errors, used to keep the service working.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To run your account, give lessons, answers and feedback, and track your progress.</li>
          <li>To add credits when you pay and to handle payment questions.</li>
          <li>To show linked parents, teachers and mentors a summary of progress. Your private tutor chats are not shown to them.</li>
          <li>To keep the service safe and fix problems.</li>
        </ul>
        <p>We do not sell your personal information and we do not show advertising.</p>
      </section>
      <section>
        <h2>Services we use</h2>
        <p>We share only the information each service needs to do its job:</p>
        <ul>
          <li>Google Gemini, to generate lessons, answers and homework feedback. We remove names and contact details from what we send.</li>
          <li>ElevenLabs (voice) and Simli (AI teacher video), to speak and show lessons.</li>
          <li>Razorpay, to process payments.</li>
          <li>Vercel and our database and file-storage providers, to host the website and store your data.</li>
          <li>Resend, to send account emails such as sign-in links.</li>
        </ul>
        <p>Some of these services process data outside India, including in the USA.</p>
      </section>
      <section>
        <h2>Children</h2>
        <p>
          Nilaa AI is used by school students. Students under 18 should use it with the consent of a
          parent or guardian. Parents can ask us to see, correct or delete their child&apos;s data at
          the email below.
        </p>
      </section>
      <section>
        <h2>How long we keep it</h2>
        <p>
          We keep your data while your account is open. If you ask us to delete your account, we
          delete your personal data within 30 days, except payment records we must keep for tax
          and accounting.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can ask to see, correct, download or delete your data, or close your account, by
          emailing <SupportEmail />.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>If we change this policy we will update the date at the top of this page.</p>
      </section>
    </LegalPage>
  );
}
