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
      lastUpdated="December 6, 2026"
    >
      <LegalSection title="1. Overview & Data Controller">
        <p>
          Postla (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) provides a
          social media scheduling, content preview, and analytics platform. This
          Privacy Policy explains what information we collect when you use
          Postla, how we process it, and the controls you have over your data.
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

      <LegalSection title="4. Google & YouTube API Services Disclosure">
        <p>
          Postla uses Google OAuth 2.0 and{' '}
          <strong>YouTube API Services</strong> (YouTube Data API v3 and YouTube
          Analytics API) when you sign in with Google or connect a YouTube
          channel. Postla&apos;s use and transfer to any other app of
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
          Specifically, when you authorize Google / YouTube, Postla accesses the
          following scopes strictly to deliver the features you initiate:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <code>userinfo.profile</code>, <code>userinfo.email</code>, and{' '}
            <code>youtube.readonly</code>: Identify your Google account and
            display your connected YouTube channel name, avatar, and channel
            metadata inside Postla.
          </li>
          <li>
            <code>youtube.upload</code>, <code>youtube</code>, and{' '}
            <code>youtube.force-ssl</code>: Upload and schedule videos you
            submit, update video metadata (title, description, tags, thumbnails,
            and privacy status), and post or manage comments at your direction.
          </li>
          <li>
            <code>yt-analytics.readonly</code>: Retrieve read-only YouTube
            channel and video analytics metrics to display inside your Postla
            Analytics dashboard.
          </li>
        </ul>
        <p>
          Google and YouTube user data is never sold, never shared with third
          parties, never used for advertising or data brokering, and never used
          to train third-party AI models. By connecting a YouTube channel, you
          also agree to the{' '}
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
          . You can disconnect your channel inside Postla or revoke Postla&apos;s
          access to your Google account at any time via{' '}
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

      <LegalSection title="8. Data Retention & Deletion">
        <p>
          We retain your workspace data and OAuth tokens only while your account
          remains active or your channel remains connected. Disconnecting a
          channel immediately removes its stored integration record and tokens.
          For step-by-step instructions on removing your account or revoking
          third-party access, visit our{' '}
          <Link
            href="/data-deletion"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            User Data Deletion
          </Link>{' '}
          page.
        </p>
      </LegalSection>

      <LegalSection title="9. Your Privacy Rights & Contact">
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
    </LegalShell>
  );
}
