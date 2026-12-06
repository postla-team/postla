import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import type { MediaActivity } from '@gitroom/orchestrator/activities/media.activity';

const { cleanupExpiredPublishedMedia } = proxyActivities<MediaActivity>({
  startToCloseTimeout: '30 minute',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

// Daily: soft-delete expired published videos and remove unreferenced objects
// according to each organization's plan retention window
export async function mediaCleanupWorkflow() {
  let loops = 0;
  while (true) {
    try {
      await cleanupExpiredPublishedMedia();
    } catch (err) {
      /** retry on next daily cycle **/
    }

    await sleep('1 day');

    if (++loops >= 30 || workflowInfo().continueAsNewSuggested) {
      return await continueAsNew<typeof mediaCleanupWorkflow>();
    }
  }
}
