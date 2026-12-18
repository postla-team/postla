import type { Metadata } from 'next';
import Link from 'next/link';
import {
  LegalSection,
  LegalShell,
  POSTLA_CONTACT_EMAIL,
} from '@gitroom/frontend/components/legal/legal.shell';

export const metadata: Metadata = {
  title: 'Privacy Policy | Postla',
  description:
    'Learn how Postla collects, uses, secures, and deletes your account and connected social media channel data.',
};

export default function PrivacyPolicyPage() {
  return (
    <LegalShell
      active="privacy"
      title="Privacy Policy"
      subtitle="How Postla collects, uses, protects, and deletes personal information and connected social media API data."
      lastUpdated="December 18, 2026"
    >
      <LegalSection title="1. Overview & Data Controller">
        <p>
          Postla (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) provides a
          social media scheduling, content preview, and analytics platform at{' '}
          <a
            href="https://usepostla.com"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            usepostla.com
          </a>
          . This Privacy Policy explains what information we collect when you
          use Postla, how we process it, and the controls you have over your
          data. Postla is operated by Adem Muhammed Erdam, based in Maltepe,
          İstanbul, Türkiye, who is the data controller of the personal
          information described here and can be reached at{' '}
          <a
            href={`mailto:${POSTLA_CONTACT_EMAIL}`}
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            {POSTLA_CONTACT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="2. Information We Collect">
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <strong>Account Information:</strong> Name, email address,
            workspace/organization name, and hashed authentication credentials
            when you register or sign in.
          </li>
          <li>
            <strong>Connected Social Channel Tokens &amp; Metadata:</strong>{' '}
            OAuth access tokens, refresh tokens, token expiration timestamps,
            and basic public profile identifiers (channel ID, handle, display
            name, avatar URL) authorized by you when connecting social media
            accounts.
          </li>
          <li>
            <strong>Content &amp; Media:</strong> Post drafts, captions,
            publication schedules, and uploaded images or videos stored solely to
            publish your scheduled content to your selected channels.
          </li>
          <li>
            <strong>Analytics &amp; Operational Logs:</strong> Channel and post
            engagement metrics fetched on your behalf, plus standard security and
            error logs.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. How We Use Information">
        <p>We use your information strictly to operate Postla for you:</p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            Authenticate your workspace session and maintain your connected
            channels.
          </li>
          <li>
            Upload media and publish or schedule posts, comments, and threads at
            the times you explicitly choose.
          </li>
          <li>
            Display channel boards, analytics insights, and publishing statuses
            inside your Postla dashboard.
          </li>
          <li>
            Prevent abuse, monitor reliability, and comply with legal
            obligations. We never sell your personal data or social media data
            to third parties.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Google, YouTube & Google Business Profile API Services Disclosure">
        <p>
          Postla uses Google OAuth 2.0,{' '}
          <strong>YouTube API Services</strong> (YouTube Data API v3 and YouTube
          Analytics API), and the <strong>Google Business Profile APIs</strong>{' '}
          when you sign in with Google, connect a YouTube channel, or connect a
          Google Business Profile location (shown in Postla as Google My
          Business). Postla&apos;s use and transfer to any other app of
          information received from Google APIs will adhere to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <p>
          Signing in with Google requests only <code>userinfo.profile</code>{' '}
          and <code>userinfo.email</code>. Connecting a YouTube channel
          additionally requests the following scopes, strictly to deliver the
          features you initiate:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <code>userinfo.profile</code> and <code>userinfo.email</code>:
            Identify your Google account (Google account ID, name, and email
            address).
          </li>
          <li>
            <code>youtube.readonly</code>: Read your YouTube channel ID, name,
            and avatar to display your connected channel inside Postla, and read
            the processing status and statistics of videos you published
            through Postla.
          </li>
          <li>
            <code>youtube.upload</code>: Upload the videos you schedule or
            publish through Postla and set the title, description, tags, privacy
            status, and thumbnail you chose.
          </li>
          <li>
            <code>yt-analytics.readonly</code>: Retrieve read-only YouTube
            channel and video analytics metrics to display inside your Postla
            Analytics dashboard.
          </li>
        </ul>
        <p>
          Postla does not edit or delete videos that are already on your
          channel, and does not read, post, or moderate YouTube comments.
        </p>
        <p>
          Connecting a Google Business Profile location requests{' '}
          <code>userinfo.profile</code>, <code>userinfo.email</code>, and{' '}
          <code>business.manage</code>. Postla uses{' '}
          <code>business.manage</code> only to:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            List the business accounts and locations you manage and show their
            name and profile photo, so you can choose which location to
            connect.
          </li>
          <li>
            Publish the Business Profile posts you schedule for the chosen
            location (text, one image, events, offers, and call-to-action
            buttons).
          </li>
          <li>
            Read that location&apos;s performance metrics (website clicks, call
            clicks, direction requests, and Google Maps impressions) to display
            inside your Postla Analytics dashboard.
          </li>
        </ul>
        <p>
          Postla does not change your business information and does not read or
          reply to reviews or questions.
        </p>
        <p>
          <strong>Limited Use.</strong> Postla uses Google user data only to
          provide and improve the user-facing features described above. We do
          not transfer it to others except as needed to provide those features,
          to comply with applicable law, for security or abuse investigation, or
          as part of a merger or acquisition with prior notice to you. We do not
          use it for serving advertisements, including retargeting or
          interest-based ads. We do not allow humans to read it unless you gave
          us explicit consent for specific data, it is necessary for security
          purposes such as investigating abuse, it is necessary to comply with
          applicable law, or the data is aggregated and anonymized for internal
          operations.
        </p>
        <p>
          <strong>Storage and retention.</strong> The Google data we store is
          your Google account ID and email address, your YouTube channel ID,
          name, and avatar URL, your Business Profile location ID, name, and
          photo, and the OAuth access and refresh tokens (AES-256 encrypted).
          For channels connected through Zernio (see Service Providers), the
          Google OAuth tokens are held by Zernio and Postla stores only a
          reference to the connected account. Analytics, video statistics, and location metrics are fetched to
          render your dashboard and may be cached temporarily. We keep this data
          while your account is active and your channel or location is
          connected, and erase it as described in{' '}
          <a
            href="#retention"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Data Retention &amp; Deletion
          </a>
          .
        </p>
        <p>
          Google, YouTube, and Business Profile user data is never sold, never
          shared with third parties other than the service providers that
          process it on our behalf to run Postla (see Service Providers below),
          never used for
          advertising or data brokering, and never used to train third-party AI
          models. By connecting a YouTube channel, you also agree to the{' '}
          <a
            href="https://www.youtube.com/t/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            YouTube Terms of Service
          </a>{' '}
          and the{' '}
          <a
            href="https://policies.google.com/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Google Privacy Policy
          </a>
          . You can disconnect your channel or location inside Postla or revoke
          Postla&apos;s access to your Google account at any time via{' '}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Google Security Settings
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="5. Meta (Instagram, Facebook Pages, Threads) Disclosure">
        <p>
          When you connect an Instagram professional account, Facebook Page, or
          Threads profile, Postla requests only the permissions required to read
          connected pages/profiles, publish your scheduled posts/media, manage
          post comments when requested, and display insights in your workspace.
          We do not collect private direct messages or share Meta platform data
          outside your workspace.
        </p>
      </LegalSection>

      <LegalSection title="6. TikTok, X (Twitter), Pinterest & Bluesky Disclosure">
        <p>
          When you authorize TikTok, X (Twitter), Pinterest, or Bluesky, Postla
          accesses only the OAuth scopes or session credentials necessary to
          identify your profile/boards, publish your chosen posts or videos, and
          retrieve post performance metrics requested in the dashboard.
        </p>
      </LegalSection>

      <LegalSection title="7. Data Storage & Security">
        <p>
          All connected OAuth access tokens, refresh tokens, and integration
          credentials are encrypted at rest using AES-256 encryption before
          being stored in the database. All data in transit between your
          browser, Postla servers, and social platform APIs is encrypted over
          HTTPS/TLS.
        </p>
      </LegalSection>

      <LegalSection title="8. Service Providers">
        <p>
          We use a small number of service providers that process data on our
          behalf and only for running Postla:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <strong>Hosting and infrastructure:</strong> stores and serves your
            workspace data, including the encrypted tokens described above.
          </li>
          <li>
            <strong>Unified social API (Zernio):</strong> for some channels,
            including YouTube and Google Business Profile, the connection to
            the platform is made through Zernio (zernio.com), a unified social
            media API that processes data on our behalf. In that case you sign
            in on Zernio&apos;s authorization page, Zernio holds the OAuth
            tokens, receives the content and media you schedule so it can
            publish them, and returns the channel analytics shown in your
            dashboard. We share only what is needed to publish and report for
            the channel you connected.
          </li>
          <li>
            <strong>Payments:</strong> subscriptions are billed by Polar. Card
            details are entered with the payment provider and are not stored by
            Postla.
          </li>
          <li>
            <strong>Email:</strong> transactional emails such as account and
            support messages.
          </li>
          <li>
            <strong>Error monitoring:</strong> Sentry receives technical error
            reports so we can fix problems.
          </li>
          <li>
            <strong>AI features:</strong> when you use an AI feature, the text
            or media you submit to it is sent to the AI provider to generate
            the result. OAuth tokens and Google or YouTube account data are not
            sent.
          </li>
          <li>
            <strong>Site measurement:</strong> where enabled, Google Tag Manager
            measures visits and sign-ups on Postla&apos;s own pages. It does not
            receive data obtained through Google API Services.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="retention" title="9. Data Retention & Deletion">
        <p>
          We retain your workspace data and OAuth tokens while your account
          remains active. When you delete a channel inside Postla, we stop using
          it immediately: its scheduled posts are cancelled, it is removed from
          your workspace, and its tokens are no longer used to access the
          platform. The deactivated channel record, including its AES-256
          encrypted tokens, stays in our database until your account is deleted
          or you ask us to erase it, and we then remove it permanently within
          30 days. For a channel connected through Zernio, deleting it in Postla
          also asks Zernio to delete the connected account. To end Postla&apos;s access at the source immediately, also
          revoke it in your Google Account Permissions or the settings of the
          other platform. For step-by-step instructions on removing your account
          or revoking third-party access, visit our{' '}
          <Link
            href="/data-deletion"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            User Data Deletion
          </Link>{' '}
          page.
        </p>
      </LegalSection>

      <LegalSection title="10. Your Privacy Rights & Contact">
        <p>
          Depending on your jurisdiction (including GDPR and KVKK), you may
          request access to, correction of, export of, or deletion of your
          personal data at any time. To exercise these rights or ask privacy
          questions, contact us at{' '}
          <a
            href={`mailto:${POSTLA_CONTACT_EMAIL}`}
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            {POSTLA_CONTACT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="11. Changes to This Policy">
        <p>
          We update this policy when our practices change. If we change how
          Postla accesses, uses, stores, or shares Google user data, we will
          notify you by email or in the app before the change takes effect. The
          date at the top of this page shows when it was last updated.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
