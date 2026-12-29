import Link from "next/link";
import { B, LegalPage, Mail, P, Section, Sub, UL } from "../parts";

// The Privacy Policy from DiplomaPro's launch (1 December 2026): adds
// practice and progress data, DiplomaBro and coursework reviews (processed
// by Anthropic), payments (Stripe), games, codes and Squads, and the
// services behind them (rate limiting, error tracking, analytics). Mock orals
// (speech turned into text by Deepgram, with consent) were added on 23 December.

const link = "text-primary hover:underline";

export function PrivacyDecember2026() {
  return (
    <LegalPage title="DiplomaHub Privacy Policy" updated="Last updated: 23/12/2026">
      <P>
        DiplomaHub (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) operates diplomahub.org (the &quot;Platform&quot;), a platform for IB Diploma Programme
        students, alumni and contributors with study resources, articles, a personal planner (the Hub), practice questions, progress tracking, games, and
        DiplomaPro, a paid subscription with the AI study partner DiplomaBro and coursework reviews. This policy explains what information we collect, how we
        use it, who we share it with, and the choices you have.
      </P>

      <Section title="1. Data Controller">
        <P>The controller responsible for your personal data is:</P>
        <P bold>
          ANDY NATHAN PIEUME TCHIYEP — <Mail />
        </P>
        <P>
          Postal address:{" "}
          <Link href="/legal/impressum" className={link}>
            Impressum
          </Link>
          .
        </P>
      </Section>

      <Section title="2. Who This Applies To">
        <P>
          DiplomaHub is for users aged 13 and over. If you are under the age of majority where you live, you confirm that a parent or guardian has allowed you
          to use the Platform where local law requires it, and to sign up for DiplomaPro. We do not knowingly collect personal information from children under
          13 and will delete it promptly if we learn we have.
        </P>
      </Section>

      <Section title="3. Information We Collect">
        <Sub>Account and profile</Sub>
        <UL>
          <li>
            Name or display name, email address and password (handled by Supabase Auth; we never see your password). If you sign in with Google, we receive your
            name, email address and profile picture from Google.
          </li>
          <li>Profile details you add: IB year, exam session, subjects and levels, bio, avatar</li>
          <li>Your settings: theme, accent colour, background, hidden leaderboard place, hidden Pro badge, dismissed tips</li>
          <li>If you join the DiplomaPro waitlist without an account, your email address</li>
        </UL>

        <Sub>What you create and do on the Platform</Sub>
        <UL>
          <li>Articles, resources, comments, and discussion posts made before discussions were retired</li>
          <li>Hub planner data: subjects, items with titles, dates and times, stages, completion and notes; study sessions; imported calendar events (Section 6)</li>
          <li>
            Practice: the sets you build or open, your answers, marks, time spent per question, and an activity log of practice used for your strength maps,
            suggestions and Progress
          </li>
          <li>Progress: test results and grades you log, and grade boundaries you set for your school</li>
          <li>Codes and sharing: codes you create and redeem, and how often your codes were used</li>
          <li>Squads you create or join, and the shared sets and test dates in them</li>
          <li>
            Games: Forty-Five guesses and results, Flags runs, and in Deadline your rooms, answers, chat messages and (for guests) the guest name you choose
          </li>
          <li>In-app notifications we create for you, and messages you send us</li>
        </UL>

        <Sub>DiplomaPro and AI features</Sub>
        <UL>
          <li>
            Your conversations with DiplomaBro, including anything attached to them (a practice question, your answer and its markscheme, a set or plan Bro
            built, a coursework comment). Photos and PDF pages you send Bro are used to answer you and aren&apos;t stored: the chat only keeps a note that there
            were some.
          </li>
          <li>
            Practice marked by Bro: what you typed or what Bro read from your pages, its marks and comments. The photos themselves are used to mark your work and aren&apos;t stored.
          </li>
          <li>What DiplomaBro remembers about you (Bro memory), which you can see, edit and delete</li>
          <li>Briefs Bro writes for your Home and Hub, and &quot;This is wrong&quot; reports you send</li>
          <li>Coursework you upload for review (PDF files and the text in them), the marks, comments and feedback, and your draft history</li>
          <li>
            Mock orals: the extracts or picture, global issue or theme, and outline or notes you enter, photos of the pages you add for them, the text of what you said in the oral and the questions, how long you spoke and paused,
            your feedback and estimated marks, and when you gave or took back permission for the microphone. We don&apos;t keep a recording of your voice, and the
            talk with Bro afterwards isn&apos;t saved.
          </li>
          <li>Usage counts (for example Bro messages per day and reviews per month) used for limits, and technical logs of AI usage (such as message length and cost) used to run the service</li>
        </UL>

        <Sub>Payments</Sub>
        <UL>
          <li>
            Your Stripe customer reference, the plan you chose (and the exam session for Until your exams), the status of your sign-up, amounts charged, dates,
            and references to your payment method and subscription
          </li>
          <li>
            We <B>never receive your full card number</B>: payment details go directly to Stripe. We may show you the type of payment method and the last four
            digits of a card, which we read from Stripe.
          </li>
        </UL>

        <Sub>Collected automatically</Sub>
        <UL>
          <li>Technical data such as IP address, browser and device type, processed by our hosting and database providers when you use the Platform</li>
          <li>Pages and actions with timestamps (for example last active time), to run and improve the Platform</li>
          <li>Your IP address or account ID, briefly, to limit how many requests can be made (rate limiting) and prevent abuse</li>
          <li>Error reports when something breaks (what failed, browser and device details)</li>
          <li>Anonymous page-view statistics without cookies (Vercel Web Analytics)</li>
          <li>
            How you found us, saved with your account when you sign up: the site you came from (its name only), any campaign tags in the link, and the first page
            you opened. We don&apos;t use a cookie for this.
          </li>
          <li>Which study emails we sent you and when, so you don&apos;t get one twice</li>
          <li>When a calendar app last fetched your private calendar link, if you created one</li>
        </UL>
      </Section>

      <Section title="4. How We Use Information">
        <UL>
          <li>To create and run your account and show your public profile and contributions</li>
          <li>To provide the Hub, practice and marking, Progress, games, codes and Squads</li>
          <li>To provide mock orals: hearing you, asking questions about what you said, speaking them, and writing your feedback</li>
          <li>To provide DiplomaPro: DiplomaBro, coursework reviews, the brief, limits and the Pro badge</li>
          <li>To take payments, manage your plan, handle cancellations, withdrawals and refunds, and keep the records the law requires</li>
          <li>To send account emails (sign-up confirmation, password reset) and service messages about your account or plan</li>
          <li>
            To send occasional study emails (for example about an unfinished set or your exams coming up). Every one has a link to stop them, and you can switch
            them off under Notifications
          </li>
          <li>To keep the Platform secure, prevent abuse and cheating, enforce our Terms, and fix errors</li>
          <li>To understand how the Platform is used and improve it (we use aggregated statistics for this where possible)</li>
        </UL>
        <P>
          We don&apos;t sell your personal information, don&apos;t use advertising trackers, and don&apos;t use your private content (Hub, practice, chats,
          coursework) to promote DiplomaHub.
        </P>
      </Section>

      <Section id="ai" title="5. DiplomaBro, Coursework Reviews and AI Processing">
        <P>
          DiplomaBro and coursework reviews are powered by AI models from <B>Anthropic</B> (Anthropic, PBC, USA), which processes data on our behalf as a
          processor. When you use these features, we send Anthropic what is needed to answer you:
        </P>
        <UL>
          <li>Your message, any photos or PDF pages you attach, and the recent conversation</li>
          <li>
            Context about you that makes the answer relevant: your subjects and levels, exam session, upcoming Hub items, recent practice and results, and Bro
            memory
          </li>
          <li>When you ask about a question: the question, your answer and the markscheme</li>
          <li>When Bro marks your practice: the answers you typed, photos of your pages if you add them, and the questions and their markscheme</li>
          <li>For a coursework review: the uploaded document and its text, the subject and criteria</li>
          <li>For a mock oral: your first name, extracts or picture, global issue or theme, and outline or notes (and the photos or PDF pages you add, to read them), and the text of what you said</li>
        </UL>
        <P>
          Under its commercial terms, Anthropic does not use this data to train its models. It may keep it for a limited period for safety and abuse
          monitoring, as set out in its terms. Don&apos;t put sensitive personal information (for example health details or other people&apos;s data) in chats
          or uploads; Bro&apos;s memory skips details like these.
        </P>
        <P>
          AI marks and feedback are suggestions to help you study. They are not automated decisions with legal or similarly significant effects on you, and they
          are not official marks.
        </P>
      </Section>

      <Section id="oral" title="5a. Mock Orals, Talking to Bro and Your Voice">
        <P>
          If you choose to speak in a mock oral or talk to Bro out loud, your browser sends the sound from your microphone to <B>Deepgram</B> (Deepgram, Inc., USA) on its servers in
          the EU, which turns it into text while you speak and turns the examiner&apos;s or Bro&apos;s words into speech. The microphone is only on during the oral and the talk
          with Bro afterwards, or while you are on a voice call with Bro. The text of a call is saved with your chats with Bro, where you can delete it; we also keep when
          each call started and how long it lasted, to count your minutes.
        </P>
        <UL>
          <li>We never store the sound of your voice, and we ask Deepgram on every request not to keep it or use it to improve its models.</li>
          <li>We don&apos;t use your voice to identify you or to work out your mood, accent or anything else about you. Feedback is written from the text only.</li>
          <li>
            We ask for your consent before the microphone is used for the first time. You can take it back at any time on the mock orals page; you can then still
            type instead. This doesn&apos;t affect what was done before.
          </li>
          <li>If you are under 16, a parent or guardian must agree as well.</li>
          <li>Speak somewhere the microphone won&apos;t pick up other people, and don&apos;t say anything private about yourself or others.</li>
        </UL>
      </Section>

      <Section title="6. The Hub and Calendar Features">
        <P>
          <B>Planner data:</B> Items, subjects, notes and study sessions are private to your account; access controls ensure only you can see or change them.
        </P>
        <P>
          <B>Importing calendar files:</B> When you upload a calendar file (.ics), we read it on our servers to show you a preview. Only the events you confirm are
          saved (title, date and time, and the event&apos;s identifier to avoid duplicates). We don&apos;t store descriptions, locations or attendees, and the
          file itself is not kept. You can undo an import from the Hub.
        </P>
        <P>
          <B>Private calendar link:</B> If you create one, calendar apps can show your Hub items through a secret link. We store only a hashed version of its
          secret. The feed includes item titles, subjects, dates, times and completion, never your notes. Anyone with the link can see it, so don&apos;t share
          it; you can make a new link at any time, which disables the old one.
        </P>
      </Section>

      <Section title="7. How Information Is Shared">
        <Sub>With other users</Sub>
        <UL>
          <li>Your public profile, published articles, resources and comments (public pages can also be seen by visitors without an account)</li>
          <li>Your display name and scores on leaderboards and in Squads, unless you hide yourself from leaderboards</li>
          <li>Your DiplomaPro badge, unless you hide it</li>
          <li>In Deadline, players in your room see your name, answers, typing and chat</li>
          <li>How often your share codes were used can appear on your profile; people who open your codes see the sets and plans you shared</li>
        </UL>
        <P>Your Hub, practice, results, chats with Bro, Bro memory, coursework, mock orals and payment details are never visible to other users.</P>

        <Sub>With service providers (processors)</Sub>
        <UL>
          <li>
            <B>Supabase</B>: database, authentication and file storage. Our database is hosted in the EU (Ireland).
          </li>
          <li>
            <B>Vercel</B>: hosting (our server functions run in Dublin, Ireland) and cookieless Web Analytics
          </li>
          <li>
            <B>Anthropic</B>: AI models for DiplomaBro, coursework reviews and mock orals (Section 5)
          </li>
          <li>
            <B>Deepgram</B>: turning speech into text and text into speech in mock orals and voice calls with Bro, on servers in the EU (Section 5a)
          </li>
          <li>
            <B>Stripe</B>: payments (Section 8)
          </li>
          <li>
            <B>Resend</B>: sending account emails and study emails
          </li>
          <li>
            <B>Upstash</B>: rate limiting
          </li>
          <li>
            <B>Sentry</B>: error tracking
          </li>
          <li>
            <B>Google</B>: sign-in with Google, and email correspondence through Google Workspace
          </li>
        </UL>
        <P>These providers process data only on our instructions, under data processing agreements and their security commitments.</P>

        <Sub>Others</Sub>
        <UL>
          <li>
            <B>Calendar apps you connect:</B> if you add your private calendar link to Google Calendar, Apple Calendar, Outlook or another app, its provider
            fetches your feed under its own privacy policy.
          </li>
          <li>
            <B>Payment providers you choose:</B> PayPal, Google Pay, Apple Pay or Link receive the information they need to process your payment, under their own
            privacy policies.
          </li>
          <li>
            <B>Legal requirements:</B> we may disclose information if the law requires it, or to protect the rights, safety or property of DiplomaHub, our users
            or others.
          </li>
        </UL>
      </Section>

      <Section id="payments" title="8. Payments">
        <P>
          Payments for DiplomaPro are processed by <B>Stripe</B> (Stripe Payments Europe, Ltd., Ireland, and its affiliates). Stripe receives your payment
          details directly from your browser to take payments, store your payment method for the automatic charge you agreed to, and prevent fraud. Stripe is
          an independent controller for some of this processing (for example fraud prevention and legal obligations); see{" "}
          <a href="https://stripe.com/privacy" className={link} target="_blank" rel="noopener noreferrer">
            stripe.com/privacy
          </a>
          . If you choose to save your details with Link, Stripe&apos;s Link service handles them under its own terms.
        </P>
      </Section>

      <Section title="9. Cookies and Browser Storage">
        <UL>
          <li>Essential cookies keep you signed in and secure the sign-in process.</li>
          <li>Your browser&apos;s local storage remembers interface preferences on your device (for example theme and colours).</li>
          <li>
            On DiplomaPro checkout and plan pages, Stripe sets cookies needed to process payments securely and prevent fraud. They are only loaded on those pages.
          </li>
          <li>Our analytics don&apos;t use cookies. We don&apos;t use advertising cookies or trackers.</li>
        </UL>
        <P>These are all necessary for the services you ask for, so they don&apos;t need consent.</P>
      </Section>

      <Section title="10. Data Retention">
        <UL>
          <li>Account, profile and content data: while your account exists.</li>
          <li>Hub items, practice, results, Squads and codes: until you delete them or your account.</li>
          <li>Bro chats, Bro memory and coursework: until you delete them (you can delete chats, memory entries and coursework projects yourself) or your account.</li>
          <li>
            Mock orals: the text, your page pictures and the feedback until you delete the sitting, the oral or your account. Pictures you never use in an oral are
            removed when you next add some. The sound of your voice isn&apos;t kept. The record of your
            microphone permission stays with your account.
          </li>
          <li>Guest accounts in Deadline: deleted after 30 days without play. Deadline game logs: deleted after 180 days.</li>
          <li>
            Payment records: German tax and commercial law requires invoices and payment records to be kept for up to 10 years (§ 147 AO, § 257 HGB). Stripe
            keeps these transaction records; we keep what we are legally required to.
          </li>
          <li>Technical logs and error reports: for a limited period set by the provider, usually weeks.</li>
        </UL>
        <P>
          Deleting your account deletes your data from our database and ends any DiplomaPro plan, except records we must keep by law. Deleted data may remain in
          our providers&apos; backups for a limited period before it is overwritten. Some public content (for example old discussion replies) may be kept in
          anonymised form to keep conversations readable.
        </P>
      </Section>

      <Section title="11. Security">
        <P>
          We use encrypted connections (HTTPS), database access controls that limit each user to their own private data, private storage for uploaded
          coursework, and authentication by Supabase Auth, which never stores passwords in plain text. Calendar link secrets are stored only as hashes, and
          payment details stay with Stripe. No system is completely secure; if you think your account has been compromised, please contact us.
        </P>
      </Section>

      <Section title="12. Legal Basis for Processing (GDPR)">
        <P>DiplomaHub is operated from Germany and processes personal data under the EU General Data Protection Regulation (GDPR):</P>
        <UL>
          <li>
            <B>Contract</B> (Art. 6(1)(b)): to provide your account and the features you use, including the Hub, practice, games, DiplomaBro, coursework
            reviews, and DiplomaPro with its payments
          </li>
          <li>
            <B>Legitimate interests</B> (Art. 6(1)(f)): to keep the Platform secure, limit abuse and cheating, fix errors, keep track of AI usage and costs, and
            understand use through cookieless statistics
          </li>
          <li>
            <B>Legal obligation</B> (Art. 6(1)(c)): to keep tax and accounting records and respond to lawful requests
          </li>
          <li>
            <B>Consent</B> (Art. 6(1)(a)): for optional things such as using your microphone in mock orals and calls with Bro, or joining the waitlist without an account, which you can withdraw at any time
          </li>
        </UL>
      </Section>

      <Section title="13. International Data Transfers">
        <P>
          Our database and server functions are in the EU. Some providers (for example Anthropic, Deepgram, Stripe, Vercel, Sentry, Resend, Upstash and Google) may
          process data in the USA or other countries outside the EEA. Where they do, we rely on safeguards recognised under the GDPR: the EU-US Data Privacy
          Framework where the provider is certified, and otherwise the EU Standard Contractual Clauses.
        </P>
      </Section>

      <Section title="14. Your Rights (GDPR)">
        <P>If you are in the EEA, the UK or a country with similar laws, you have the right to:</P>
        <UL>
          <li>
            <B>Access</B> the personal data we hold about you
          </li>
          <li>
            <B>Rectify</B> inaccurate or incomplete data
          </li>
          <li>
            <B>Erase</B> your data, subject to legal exceptions (such as tax records)
          </li>
          <li>
            <B>Restrict</B> or <B>object to</B> processing, including processing based on legitimate interests
          </li>
          <li>
            <B>Data portability</B>: receive your data in a structured, machine-readable format
          </li>
          <li>
            <B>Withdraw consent</B> at any time where processing is based on consent
          </li>
          <li>
            <B>Lodge a complaint</B> with a data protection authority, for example the authority of your German state or the Federal Commissioner for Data
            Protection and Freedom of Information (BfDI)
          </li>
        </UL>
        <P>To exercise these rights, contact us at <Mail />.</P>
      </Section>

      <Section title="15. Your Choices">
        <UL>
          <li>Update your profile and settings in your account.</li>
          <li>Edit or delete Hub items, undo calendar imports, and make a new calendar link at any time.</li>
          <li>Delete Bro chats, see and delete what Bro remembers, and delete coursework projects and drafts.</li>
          <li>Take back microphone permission (for mock orals and talking to Bro), and delete orals and their feedback, on the mock orals page.</li>
          <li>Hide yourself from leaderboards and hide your Pro badge.</li>
          <li>Change your payment method or cancel DiplomaPro on the DiplomaPro page.</li>
          <li>Ask us for a copy of your data, a correction, or account deletion, or delete your account yourself.</li>
        </UL>
      </Section>

      <Section title="16. Contact Us">
        <P>
          Questions about this policy or your data: <Mail />
        </P>
      </Section>

      <Section title="17. Changes to This Policy">
        <P>
          We may update this policy. We post the new version here with a new &quot;Last updated&quot; date and tell you about significant changes by email or on
          the Platform.
        </P>
      </Section>
    </LegalPage>
  );
}
