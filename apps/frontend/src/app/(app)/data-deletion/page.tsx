import type { Metadata } from 'next';
import Link from 'next/link';
import {
  LegalSection,
  LegalShell,
  POSTLA_CONTACT_EMAIL,
} from '@gitroom/frontend/components/legal/legal.shell';

export const metadata: Metadata = {
  title: 'User Data Deletion | Postla',
  description:
    'Instructions for disconnecting social channels, revoking OAuth permissions, and requesting complete account data deletion in Postla.',
};

export default function DataDeletionPage() {
  return (
    <LegalShell
      active="data-deletion"
      title="User Data Deletion Instructions"
      subtitle="How to disconnect connected social channels, revoke OAuth permissions, and permanently delete your Postla account and stored data."
      lastUpdated="December 18, 2026"
    >
      <LegalSection title="1. Disconnect a Social Channel Inside Postla (Immediate)">
        <p>
          You can remove any connected Facebook Page, Instagram, Threads,
          TikTok, YouTube, Google Business Profile, X, Pinterest, or Bluesky
          channel directly inside your workspace:
        </p>
        <ol className="list-decimal pl-[20px] flex flex-col gap-[6px]">
          <li>Sign in to your Postla workspace.</li>
          <li>
            In the <strong>Channels</strong> sidebar, open the three-dot menu (⋮)
            next to the connected channel.
          </li>
          <li>
            Select <strong>Delete Channel</strong> and confirm.
          </li>
        </ol>
        <p>
          This immediately disconnects the channel: Postla stops using its
          OAuth tokens, cancels its scheduled posts, and removes it from your
          workspace. The deactivated channel record, including its AES-256
          encrypted OAuth access and refresh tokens, is permanently erased when
          you complete a full deletion request (step 3 below). To cut off
          access at the source right away, also revoke Postla on the platform
          itself (step 2).
        </p>
      </LegalSection>

      <LegalSection title="2. Revoke Access Directly on Third-Party Platforms">
        <p>
          You may also revoke Postla&apos;s authorization directly from your
          social platform security settings:
        </p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>
            <strong>Facebook &amp; Instagram:</strong> Go to{' '}
            <em>Settings &amp; Privacy → Settings → Business Integrations</em>{' '}
            and remove <strong>Postla</strong>.
          </li>
          <li>
            <strong>Threads:</strong> Open Threads{' '}
            <em>Settings → Account → Website permissions</em> and remove{' '}
            <strong>Postla Threads</strong>.
          </li>
          <li>
            <strong>Google / YouTube / Business Profile:</strong> Visit{' '}
            <a
              href="https://myaccount.google.com/permissions"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
            >
              Google Account Permissions
            </a>{' '}
            and remove access for <strong>Postla</strong>, or for{' '}
            <strong>Zernio</strong> if the channel was connected through it.
          </li>
          <li>
            <strong>TikTok, X &amp; Pinterest:</strong> Open each
            platform&apos;s <em>Security / Connected Apps</em> settings and
            revoke <strong>Postla</strong>.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Request Complete Account & Workspace Data Deletion">
        <p>
          To permanently delete your entire Postla account, workspace, scheduled
          drafts, uploaded media references, and logs:
        </p>
        <ol className="list-decimal pl-[20px] flex flex-col gap-[6px]">
          <li>
            Send an email from your registered Postla email address to{' '}
            <a
              href={`mailto:${POSTLA_CONTACT_EMAIL}?subject=Postla%20Data%20Deletion%20Request`}
              className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
            >
              {POSTLA_CONTACT_EMAIL}
            </a>
            .
          </li>
          <li>
            Use the subject line:{' '}
            <code className="px-[6px] py-[2px] rounded bg-[#090D12] border border-[#1E293B] text-[#5EEAD4]">
              Postla Data Deletion Request
            </code>
          </li>
          <li>
            Include your workspace name and, if applicable, the connected
            social handle(s) you wish to confirm removed.
          </li>
        </ol>
        <p>
          We verify and acknowledge deletion requests within{' '}
          <strong>72 hours</strong> and complete permanent removal from active
          databases and backups within <strong>30 days</strong>.
        </p>
      </LegalSection>

      <LegalSection title="4. What Data Is Deleted">
        <p>When a deletion request is completed, we permanently erase:</p>
        <ul className="list-disc pl-[20px] flex flex-col gap-[6px]">
          <li>Your Postla user profile, email, and authentication records.</li>
          <li>
            All AES-256 encrypted OAuth access tokens, refresh tokens, and
            channel metadata.
          </li>
          <li>
            Scheduled drafts, post metadata, media file references, and cached
            analytics tied exclusively to your workspace.
          </li>
        </ul>
        <p className="text-[#94A3B8]">
          Note: Posts already published to external social platforms remain on
          those platforms until you delete them directly on each network. See
          our{' '}
          <Link
            href="/privacy"
            className="text-[#5EEAD4] underline hover:text-[#99F6E4]"
          >
            Privacy Policy
          </Link>{' '}
          for full details.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
