import {
  continueAsNew,
  proxyActivities,
  sleep,
  workflowInfo,
} from '@temporalio/workflow';
import type { EmailActivity } from '@gitroom/orchestrator/activities/email.activity';

const { sendSpecialDayEmails } = proxyActivities<EmailActivity>({
  startToCloseTimeout: '30 minute',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 1,
    initialInterval: '2 minutes',
  },
});

const DAY = 86400000;
// 08:00 UTC is the same calendar day from UTC-8 to UTC+14
const SEND_HOUR_UTC = 8;

// Daily at 08:00 UTC: the members of every organization whose own or country
// special day is today get one e-mail. It sleeps first, so a deploy or a
// restart never sends outside the hour
export async function specialDayEmailWorkflow() {
  let loops = 0;
  while (true) {
    const now = Date.now();
    const today = new Date(now);
    today.setUTCHours(SEND_HOUR_UTC, 0, 0, 0);
    await sleep(
      today.getTime() > now ? today.getTime() - now : today.getTime() + DAY - now
    );

    // one page of organizations an activity, a failed day is tried again the
    // next day and the workflow keeps going
    try {
      let cursor: string | null = null;
      do {
        cursor = await sendSpecialDayEmails({ cursor: cursor || undefined });
      } while (cursor);
    } catch (err) {
      /** the next day **/
    }

    // keep the history small
    if (++loops >= 30 || workflowInfo().continueAsNewSuggested) {
      return await continueAsNew<typeof specialDayEmailWorkflow>();
    }
  }
}
