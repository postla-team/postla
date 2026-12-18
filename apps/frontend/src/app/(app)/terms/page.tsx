import type { Metadata } from 'next';
import Link from 'next/link';
import {
  LegalSection,
  LegalShell,
  POSTLA_CONTACT_EMAIL,
  POSTLA_REPO_URL,
} from '@gitroom/frontend/components/legal/legal.shell';

export const metadata: Metadata = {
  title: 'Terms of Service | Postla',
  description:
    'Terms of Service governing access to and use of the Postla social media scheduling platform.',
};

export default function TermsOfServicePage() {
  return (
    <LegalShell
      active="terms"
      title="Terms of Service"
      subtitle="Rules, responsibilities, and third-party platform terms that apply when using Postla."
      lastUpdated="December 4, 2026"
    >
      <LegalSection title="1. Acceptance of Terms">
        <p>
          By creating an account or using Postla, you agree to be bound by these
          Terms of Service and our{' '}
          <Link
            href="/privacy"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Privacy Policy
          </Link>
          . If you use Postla on behalf of an organization, you confirm that you
          have authority to accept these terms for that organization.
        </p>
      </LegalSection>

      <LegalSection title="2. Account Registration & Security">
        <p>
          You must provide accurate account information and safeguard your login
          credentials. You are responsible for all activity occurring within
          your workspace and for managing team member permissions appropriately.
        </p>
      </LegalSection>

      <LegalSection title="3. User Content & Ownership">
        <p>
          You retain 100% ownership and intellectual property rights to all
          text, images, videos, and media you upload or schedule through Postla.
          You grant Postla only a limited, revocable license to store, process,
          and transmit that content solely to deliver the scheduling and
          publishing features you initiate.
        </p>
      </LegalSection>

      <LegalSection title="4. Third-Party Social Platform Terms">
        <p>
          Postla integrates with external platforms on your behalf. By
          connecting your accounts, you also agree to comply with each
          connected platform&apos;s respective terms and policies, including:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <strong>YouTube:</strong> By connecting a YouTube channel, you agree
            to be bound by the{' '}
            <a
              href="https://www.youtube.com/t/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
            >
              YouTube Terms of Service
            </a>
            .
          </li>
          <li>
            <strong>Meta Platforms (Instagram, Facebook Pages, Threads):</strong>{' '}
            Subject to Meta Platform Terms and Community Standards.
          </li>
          <li>
            <strong>TikTok, X (Twitter), Pinterest &amp; Bluesky:</strong>{' '}
            Subject to each network&apos;s applicable Terms of Service,
            Developer Policies, and Community Guidelines.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Acceptable Use">
        <p>You agree not to use Postla to:</p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            Distribute spam, automated engagement manipulation, malware,
            unlawful content, or content that infringes third-party copyrights.
          </li>
          <li>
            Attempt to bypass API rate limits, platform security controls, or
            authorization boundaries.
          </li>
          <li>
            Publish content you do not own or lack permission to distribute.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Open-Source Software & License">
        <p>
          Postla is open-source software licensed under the GNU Affero General
          Public License v3.0 (GNU AGPL-3.0), based on Postiz. Source code is
          available at{' '}
          <a
            href={POSTLA_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            {POSTLA_REPO_URL}
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="7. Service Availability & Limitation of Liability">
        <p>
          Postla is provided &quot;AS IS&quot; and &quot;AS AVAILABLE&quot;
          without warranties of any kind, express or implied. Because publishing
          relies on third-party social network APIs, we do not guarantee
          uninterrupted availability or delivery if an external API experiences
          outages, rate limits, or policy changes. To the maximum extent
          permitted by law, Postla shall not be liable for any indirect,
          incidental, or consequential damages arising from your use of the
          service.
        </p>
      </LegalSection>

      <LegalSection title="8. Termination & Contact">
        <p>
          You may stop using Postla and request full deletion of your data at
          any time via our{' '}
          <Link
            href="/data-deletion"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            User Data Deletion
          </Link>{' '}
          instructions. Postla is operated by Adem Muhammed Erdam, based in
          Maltepe, İstanbul, Türkiye. For questions regarding these Terms,
          contact{' '}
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
