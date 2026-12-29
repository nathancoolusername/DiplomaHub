import Link from "next/link";
import { B, Box, LegalPage, Mail, OL, P, Section, Sub, UL } from "../parts";
import { CONFIRM_DAYS, LIST_PRICE, PAY_ONCE_DISCOUNT, TIERS, campaignEndLabel, campaignEndLabelWithYear, euros } from "@/lib/campaign";
import { BRO_PER_MONTH, DAILY_CAPS, REVIEW_CAPS, PRO_ORALS_PER_MONTH, PRO_PHOTO_MARKS_PER_MONTH, PRO_TYPED_MARKS_PER_MONTH, BRO_VOICE_MINUTES } from "@/lib/plans";

// The Terms of Service from DiplomaPro's launch (1 December 2026): adds
// practice, DiplomaBro and coursework reviews, games and codes, and the paid
// DiplomaPro subscription (launch campaign, automatic charge, cancelling,
// the right of withdrawal). Prices and limits come from lib/campaign.ts and
// lib/plans.ts so this page can't drift from what the site charges.

const link = "text-primary hover:underline";
const tiers = [...TIERS].sort((a, b) => a.at - b.at);
const lowest = tiers[tiers.length - 1];
const discount = `${Math.round(PAY_ONCE_DISCOUNT * 100)}%`;

export function TermsDecember2026() {
  return (
    <LegalPage title="DiplomaHub Terms of Service" updated="Last updated: 23/12/2026">
      <P>
        Welcome to DiplomaHub, a platform for IB Diploma Programme students, alumni and contributors. It offers study resources and articles, a personal planner
        (the Hub), practice questions with marking, progress tracking, games, and DiplomaPro, a paid subscription with DiplomaBro and coursework reviews
        (together the &quot;Platform&quot;; &quot;we&quot;, &quot;us&quot;). By creating an account or using the Platform, you agree to these Terms of Service
        (&quot;Terms&quot;). If you do not agree, please do not use the Platform.
      </P>

      <Section title="1. Eligibility">
        <P>
          You must be at least 13 years old to use DiplomaHub. If you are under the age of majority in your country (18 in Germany), you confirm that a parent
          or guardian has allowed you to use the Platform where local law requires it, and that{" "}
          <B>you have their permission before you sign up for DiplomaPro or any other paid feature</B>. We may ask for that permission to be confirmed.
        </P>
        <P>
          DiplomaHub is an independent, student-run platform.{" "}
          <B>We are not affiliated with, endorsed by, or officially connected to the International Baccalaureate Organization (IBO).</B> &quot;IB&quot;,
          &quot;International Baccalaureate&quot; and &quot;Diploma Programme&quot; are used descriptively to refer to the programme our users take or took.
        </P>
      </Section>

      <Section title="2. Your Account">
        <UL>
          <li>You are responsible for keeping your login details confidential and for all activity under your account. Accounts are personal: don&apos;t share one.</li>
          <li>You agree to provide accurate information (for example your IB year, exam session and subjects) and to keep it up to date.</li>
          <li>You can sign in with an email and password or with Google.</li>
          <li>
            Some games (Deadline) can be played as a guest without an account. Guest accounts are temporary and are deleted after 30 days without play.
          </li>
          <li>
            You may stop using the Platform and delete your account at any time. Deleting your account deletes your data as described in our Privacy Policy and
            ends any DiplomaPro plan (see Section 8).
          </li>
          <li>We may suspend or terminate accounts that break these Terms, give false information, or harm other users or the Platform.</li>
        </UL>
      </Section>

      <Section title="3. User Content">
        <P>
          You can submit articles, resources, comments and other public content (&quot;User Content&quot;). Discussion posts made before the discussion feature
          was retired are also User Content.
        </P>
        <P>
          <B>Ownership:</B> You keep ownership of the content you submit.
        </P>
        <P>
          <B>Licence to us:</B> By submitting User Content you grant DiplomaHub a non-exclusive, worldwide, royalty-free licence to host, store, display,
          reproduce and distribute it on the Platform to operate and promote DiplomaHub. This licence ends when you delete the content or your account, except
          where it has already been shared, downloaded or referenced by other users.
        </P>
        <P>
          <B>Private content:</B> Your Hub items, practice answers, results, conversations with DiplomaBro and coursework you upload for review are private.
          They are not published or used to promote DiplomaHub. We only process them to provide those features to you (see the Privacy Policy, including how
          AI features process them).
        </P>
        <P bold>You agree that content you submit or upload:</P>
        <UL>
          <li>Is yours, or you have the right to share or upload it</li>
          <li>Does not include official IB past papers, copyrighted textbook excerpts or other material you don&apos;t have the rights to distribute</li>
          <li>Does not contain harassment, hate speech, or plagiarised work presented as original, and doesn&apos;t break academic integrity rules</li>
          <li>Complies with applicable law</li>
        </UL>
        <P>We may remove content that breaks these Terms, including after a valid takedown notice (Section 4).</P>
      </Section>

      <Section title="4. Notice and Takedown">
        <P>
          DiplomaHub hosts User Content and does not check every submission before it is published. If you believe content on the Platform infringes your
          copyright or other rights, contact <Mail /> with:
        </P>
        <OL>
          <li>A description of the work or material you believe is infringed</li>
          <li>The URL or location of the content on the Platform</li>
          <li>Your contact information</li>
          <li>A statement that you believe in good faith the use is not authorised</li>
          <li>A statement, in good faith, that the information is accurate and that you are the rights holder or authorised to act for them</li>
        </OL>
        <P>
          We review valid notices promptly and remove or disable access to content where appropriate. Users who repeatedly submit infringing content may have
          their accounts suspended or terminated. If you believe your content was removed in error, you can ask us to review it. This process is meant to meet
          notice-and-takedown obligations under EU law, including the Digital Services Act (DSA).
        </P>
      </Section>

      <Section title="5. The Hub and Planning Features">
        <UL>
          <li>
            <B>You are responsible for your own deadlines.</B> Always confirm official dates and requirements with your school, teachers, IB coordinator and
            universities. Suggested items, stages, dates, study sessions (including ones DiplomaBro adds) and reminders are general guidance, not official
            deadlines.
          </li>
          <li>Recommended resources are suggestions and may not match your school&apos;s requirements.</li>
          <li>
            Calendar sync, notifications and reminders may be delayed, incomplete or unavailable. Calendar apps refresh subscribed calendars on their own
            schedule. Don&apos;t rely on them as your only record of important deadlines.
          </li>
          <li>Only import calendar files you have the right to use.</li>
          <li>
            Anyone with your private calendar link can see the items it includes. Keep it confidential; you can make a new link at any time to disable the old
            one.
          </li>
        </UL>
      </Section>

      <Section title="6. Practice, Marking and Progress">
        <UL>
          <li>
            Practice questions are written in the style of IB exams by DiplomaHub, some with the help of AI, and checked before use. They are{" "}
            <B>not official IB papers or markschemes</B>.
          </li>
          <li>
            Marks, markscheme points, strength maps, suggestions and grade boundaries are estimates to help you practise. They don&apos;t predict your IB
            grades, and the grade boundaries we show are based on past published boundaries, which change every session.
          </li>
          <li>Results and grades you log on Progress are private to you.</li>
        </UL>
      </Section>

      <Section title="7. DiplomaBro and Other AI Features">
        <P>
          DiplomaBro (chat, hints, explanations, sets and plans it builds, the brief on Home and the Hub) and coursework reviews use AI models provided by
          Anthropic. You understand and agree that:
        </P>
        <UL>
          <li>
            <B>AI can be wrong.</B> Answers, explanations, marks and feedback may contain mistakes. Check important information with your teachers, your
            textbooks and official IB material.
          </li>
          <li>
            <B>Coursework reviews are feedback, not official marks.</B> The marks per criterion are an estimate of how a moderator might see your draft. They
            are not IB marks, not your teacher&apos;s marks, and not a prediction of your final grade.
          </li>
          <li>
            Only upload coursework that is yours, and don&apos;t upload other people&apos;s personal information. Bro gives feedback on your work; it does not
            write it for you.
          </li>
          <li>
            <B>Academic integrity:</B> follow your school&apos;s and the IBO&apos;s rules on AI. Do not submit text written by Bro, or by any AI, as your own
            work. You are responsible for what you submit to your school.
          </li>
          <li>
            DiplomaBro can remember things you tell it to make its help more relevant. You can see, edit and delete what it remembers, and delete your chats,
            at any time.
          </li>
          <li>
            AI features have usage limits (Section 8). Don&apos;t use automated tools to send messages to Bro or to extract the question bank through it.
          </li>
        </UL>
      </Section>

      <Section id="diplomapro" title="8. DiplomaPro (paid subscription)">
        <Sub>8.1 What it includes</Sub>
        <P>
          DiplomaPro adds DiplomaBro on every page, coursework reviews (IA, EE and TOK), the Midnight theme and backgrounds, and other features listed on the{" "}
          <Link href="/pro" className={link}>
            DiplomaPro page
          </Link>
          . Practice from the question bank stays free. Pro features have fair-use limits, shown on the DiplomaPro page and in your account (for example{" "}
          {DAILY_CAPS.bro_message.pro} Bro messages a day and, from 1 January 2027, {BRO_PER_MONTH} a month; {REVIEW_CAPS.pro} coursework reviews a month;{" "}
          {PRO_ORALS_PER_MONTH} mock orals a month; {PRO_PHOTO_MARKS_PER_MONTH} photo markings a month; {PRO_TYPED_MARKS_PER_MONTH} sets with typed answers marked a month; {BRO_VOICE_MINUTES} minutes a month of talking to Bro). We may adjust limits and features to keep the
          service working well, and will tell you in advance about changes that reduce what you get.
        </P>
        <P>
          Without DiplomaPro, you can get one free coursework review, plus one more for each friend who makes a new account through your invite link (up to
          three). Free reviews come from a limited budget and stop when it runs out; we may end the offer at any time. Reviews you&apos;ve already had stay
          yours to read.
        </P>

        <Sub>8.2 Plans and prices</Sub>
        <UL>
          <li>
            <B>Monthly:</B> a payment each month until you cancel. After the launch campaign the price is {euros(LIST_PRICE)} a month for new
            sign-ups: the first payment is taken when you sign up, and the next ones on the same day of each month.
          </li>
          <li>
            <B>Until your exams:</B> one payment for every month from the first payment until shortly after your exam session, at {discount} off the monthly
            price. After the launch campaign it is taken when you sign up. The months covered and the end date are shown before you sign up.
          </li>
          <li>Prices are in euros and are the final prices you pay. The price and what it covers are shown before you confirm.</li>
        </UL>

        <Sub>8.3 Launch campaign 2026–27</Sub>
        <Box>
          <P>
            From launch (1 December 2026) until {campaignEndLabelWithYear}, you can join DiplomaPro by saving a payment method. <B>Nothing is charged when you sign up.</B> The campaign was first set to end on 14 December 2026 and was extended on 9 December 2026: anyone who joined before then keeps their free trial until the new date, and nothing is charged before it.
          </P>
          <UL>
            <li>
              <B>Free trial:</B> you get DiplomaPro straight away, free, until {campaignEndLabel}. During the trial, limits are lower (for example{" "}
              {DAILY_CAPS.bro_message.trial} Bro messages a day and {REVIEW_CAPS.trial} coursework review).
            </li>
            <li>
              <B>Launch price:</B> the monthly price depends on how many students have joined and not cancelled when the campaign ends:{" "}
              {tiers.map((t, i) => `${euros(t.price)}${t.at === 0 ? " to start" : ` from ${t.at} students`}${i < tiers.length - 1 ? ", " : ""}`)}. Everyone in
              the campaign pays the same final price. It is never more than {euros(tiers[0].price)} and never less than {euros(lowest.price)} a month. The live
              count is shown on the DiplomaPro page and can go down as well as up if people cancel.
            </li>
            <li>
              <B>Automatic payment:</B> by saving a payment method you authorise us, through our payment provider Stripe, to charge it automatically on{" "}
              {campaignEndLabelWithYear}: the final monthly price for Monthly, or the full amount for Until your exams. For Monthly, you also authorise a payment
              of the same price each month after that until you cancel.
            </li>
            <li>
              <B>If your bank asks you to approve the payment</B> or declines it, we&apos;ll show you how to approve it or use another payment method. You have{" "}
              {CONFIRM_DAYS} days to do so. If you don&apos;t, your trial ends and you are not charged.
            </li>
          </UL>
        </Box>

        <Sub>8.4 Payment</Sub>
        <P>
          Payments are processed by Stripe. We never see or store your full card number. Depending on your country and device, you can pay by card (including
          Google Pay and Apple Pay), PayPal or other methods shown at checkout, each under its provider&apos;s terms. You can change your payment method on the
          DiplomaPro page. If a monthly payment fails, we and Stripe may try again over a few days; if it still fails, DiplomaPro ends.
        </P>

        <Sub>8.5 Cancelling</Sub>
        <UL>
          <li>
            <B>Before {campaignEndLabel}:</B> cancel at any time on the DiplomaPro page. You won&apos;t be charged, your saved payment method is removed, and your
            free trial ends straight away. You can join again before the campaign ends.
          </li>
          <li>
            <B>Monthly:</B> cancel at any time on the DiplomaPro page. DiplomaPro continues until the end of the month you have paid for and you aren&apos;t
            charged again. There are no refunds for part of a month, except under Section 8.6 or where the law requires.
          </li>
          <li>
            <B>Until your exams:</B> a one-off payment for the period shown; it doesn&apos;t renew. There are no refunds for unused time, except under Section 8.6
            or where the law requires.
          </li>
          <li>You can also cancel by emailing <Mail /> from the email address of your account.</li>
        </UL>

        <Sub>8.6 Right of withdrawal (consumers in the EU)</Sub>
        <Box>
          <P bold>Right of withdrawal</P>
          <P>
            You have the right to withdraw from this contract within 14 days without giving any reason. The withdrawal period is 14 days from the day the
            contract is concluded (the day you sign up for DiplomaPro).
          </P>
          <P>
            To exercise the right of withdrawal, you must inform us (Andy Nathan Pieume Tchiyep, DiplomaHub, address as given in the{" "}
            <Link href="/legal/impressum" className={link}>
              Impressum
            </Link>
            , <Mail />) of your decision by a clear statement, for example an email. You can use the model form below, but you don&apos;t have to. To meet the
            deadline, it is enough to send your notice before the withdrawal period has expired.
          </P>
          <P bold>Effects of withdrawal</P>
          <P>
            If you withdraw, we will refund all payments we have received from you without undue delay and at the latest within 14 days of the day we receive
            your notice, using the same payment method you used, unless agreed otherwise. You will not be charged any fees for the refund. If you asked us to
            start providing DiplomaPro during the withdrawal period, you pay an amount proportionate to what was provided until you told us you were
            withdrawing. During the launch trial, which is free, this is usually nothing.
          </P>
          <P bold>Model withdrawal form</P>
          <P>
            (Complete and return this form only if you wish to withdraw from the contract.) To: DiplomaHub, Andy Nathan Pieume Tchiyep, address as in the
            Impressum, info@diplomahub.org. I hereby give notice that I withdraw from my contract for the following service: DiplomaPro. Signed up on: ____.
            Name: ____. Email address of the account: ____. Date: ____.
          </P>
        </Box>

        <Sub>8.7 Free trials from codes and sharing</Sub>
        <P>
          Pro trial codes and the &quot;share with 3 students&quot; reward give DiplomaPro for a set time without a payment method. They end on their own and
          never turn into a paid plan. They have the lower trial limits. The sharing reward can be claimed once per account; before launch it starts on launch
          day. We may cancel codes or rewards gained by abuse (for example fake accounts).
        </P>

        <Sub>8.8 Changes and ending</Sub>
        <P>
          We may change the price of Monthly for future months. We will tell you at least 30 days in advance, and you can cancel before the change takes
          effect. If we end DiplomaPro, or end your access for a reason that is not your breach of these Terms, we refund the unused part of any payment. If we
          end your access because you seriously broke these Terms, we may do so without a refund where the law allows.
        </P>
      </Section>

      <Section title="9. Games, Leaderboards, Squads and Codes">
        <UL>
          <li>
            Your display name, scores and contributions can appear on leaderboards and in Squads you join. You can hide yourself from every leaderboard and hide
            your DiplomaPro badge in your profile.
          </li>
          <li>
            In multiplayer games (Deadline), other players in your room see your name, your answers and your chat messages. Be respectful; the rules in Section
            11 apply.
          </li>
          <li>Share codes you create let others open your practice sets and Hub plans. How often they were used can appear on your profile.</li>
          <li>We may correct or remove scores obtained by cheating, automation or exploiting bugs.</li>
        </UL>
      </Section>

      <Section title="10. Academic Integrity">
        <P>
          DiplomaHub supports your learning; it is not a substitute for your own work. Resources, exemplars, articles, practice answers and anything DiplomaBro
          produces must not be submitted as your own work against your school&apos;s or the IBO&apos;s academic honesty rules. Exemplars show what strong work
          can look like; do not copy their research questions, data, structure or wording. Users who use the Platform for plagiarism or exam misconduct may have
          their accounts suspended.
        </P>
      </Section>

      <Section title="11. Acceptable Use">
        <P>You agree not to:</P>
        <UL>
          <li>Harass, bully or discriminate against other users, including in game chats</li>
          <li>Impersonate other people or organisations</li>
          <li>Post spam, malware or unauthorised commercial content</li>
          <li>Upload malicious or deliberately malformed files, including calendar files and coursework</li>
          <li>Try to get around security features, usage limits or payments, or access other users&apos; accounts, data or calendar links</li>
          <li>Share a DiplomaPro account, or resell access to it</li>
          <li>Scrape or bulk-download resources or questions, or send automated requests that overload or interfere with the Platform</li>
          <li>Claim an official affiliation with the IBO, a school or DiplomaHub</li>
        </UL>
        <P>We may moderate or remove content and suspend or terminate accounts that break these Terms.</P>
      </Section>

      <Section title="12. Reputation and Trust Features">
        <P>
          Badges, points, contribution scores, leaderboard places and trust indicators reflect activity on the Platform. They are not a certification of
          academic ability or of any affiliation with the IBO.
        </P>
      </Section>

      <Section title="13. Privacy">
        <P>
          Our{" "}
          <Link href="/legal/privacy-policy" className={link}>
            Privacy Policy
          </Link>{" "}
          explains what information we collect, including planner, practice and payment data, how AI features process your messages and coursework, and how we
          protect it.
        </P>
      </Section>

      <Section title="14. Disclaimers">
        <UL>
          <li>The Platform and its content are provided &quot;as is&quot;, without warranties of any kind, as far as the law allows.</li>
          <li>Much of the content is contributed by users or produced by AI; we do not guarantee that it is accurate, complete or reliable.</li>
          <li>We do not guarantee that the Hub, calendar sync, reminders, imports, games or AI features will be accurate, uninterrupted or error-free.</li>
          <li>Subject to Section 15, we are not responsible for academic outcomes, exam results, missed deadlines, or decisions based on the Platform.</li>
        </UL>
      </Section>

      <Section title="15. Limitation of Liability">
        <P>
          To the fullest extent permitted by law, DiplomaHub and its founders and contributors are not liable for indirect, incidental or consequential damages
          arising from your use of the Platform. Nothing in these Terms limits liability for intent or gross negligence, for injury to life, body or health,
          under the German Product Liability Act, or any other liability that cannot be excluded under German law (e.g. §§ 276, 309 BGB). Your statutory rights
          as a consumer are not affected.
        </P>
      </Section>

      <Section title="16. Changes to the Platform or Terms">
        <P>
          We may update these Terms or change or discontinue features. We post updated Terms on this page with a new &quot;Last updated&quot; date and, for
          significant changes, notify you by email or on the Platform before they take effect. Changes to a paid plan you already have follow Section 8.8. If you
          don&apos;t agree with updated Terms, you can cancel DiplomaPro, stop using the Platform and delete your account.
        </P>
      </Section>

      <Section title="17. Governing Law and Disputes">
        <P>
          These Terms are governed by the laws of the <B>Federal Republic of Germany</B>, excluding the UN Convention on Contracts for the International Sale of
          Goods (CISG). If you are a consumer, the mandatory consumer-protection rules of your country of residence (including EU consumer law) still apply. We
          are not willing or obliged to take part in dispute resolution proceedings before a consumer arbitration board.
        </P>
      </Section>

      <Section title="18. Contact">
        <P>
          Questions about these Terms, cancellations and withdrawals: <Mail />
        </P>
      </Section>

      <Section title="19. Severability">
        <P>
          If any provision of these Terms is found invalid or unenforceable, the rest remain in full force, and the applicable statutory provisions apply in
          place of the invalid one.
        </P>
      </Section>

      <Section title="20. Operator Information">
        <P>DiplomaHub is operated by:</P>
        <P bold>
          ANDY NATHAN PIEUME TCHIYEP — <Mail />
        </P>
        <P>
          Postal address and further details:{" "}
          <Link href="/legal/impressum" className={link}>
            Impressum
          </Link>
          .
        </P>
      </Section>
    </LegalPage>
  );
}
