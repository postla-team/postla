import { proxyActivities, sleep } from '@temporalio/workflow';
import type { IntegrationsActivity } from '@gitroom/orchestrator/activities/integrations.activity';

const { releaseLapsedZernioAccounts } = proxyActivities<IntegrationsActivity>({
  startToCloseTimeout: '10 minute',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

// Started when a subscription ends. Zernio bills every connected account, so
// after the grace period the Zernio channels of an organization that did not
// subscribe again are released. A new cancellation restarts the timer.
export async function zernioReleaseWorkflow({
  organizationId,
}: {
  organizationId: string;
}) {
  await sleep('14 days');

  // A channel Zernio refused to delete is tried again the next days
  for (let attempt = 0; attempt < 7; attempt++) {
    try {
      const { failed } = await releaseLapsedZernioAccounts(organizationId);
      if (!failed) {
        return;
      }
    } catch (err) {
      /** retry tomorrow **/
    }

    await sleep('1 day');
  }
}
