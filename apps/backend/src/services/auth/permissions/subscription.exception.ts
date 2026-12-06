import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import { AuthorizationActions, Sections, SubscriptionException } from '@gitroom/backend/services/auth/permissions/permission.exception.class';

@Catch(SubscriptionException)
export class SubscriptionExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const status = exception.getStatus();
    const error: { section: Sections; action: AuthorizationActions } =
      exception.getResponse() as any;

    const message = getErrorMessage(error);
    const triggerSource = getTriggerSource(error.section);
    const role = ctx.getRequest()?.org?.users?.[0]?.role;

    response.status(status).json({
      statusCode: status,
      message,
      section: error.section,
      triggerSource,
      url: process.env.FRONTEND_URL + '/billing',
      ...(role
        ? { canManageBillingUi: role === 'SUPERADMIN' || role === 'ADMIN' }
        : {}),
    });
  }
}

const getTriggerSource = (section: Sections): string => {
  switch (section) {
    case Sections.CHANNEL:
      return 'channel_limit';
    case Sections.POSTS_PER_MONTH:
    case Sections.SCHEDULE_HORIZON:
      return 'post_limit';
    case Sections.TEAM_MEMBERS:
      return 'pro_feature_team_members';
    case Sections.AUTO_FIRST_COMMENT:
      return 'pro_feature_auto_first_comment';
    case Sections.BULK_UPLOAD:
      return 'pro_feature_bulk_upload';
    default:
      return `pro_feature_${section}`;
  }
};

const getErrorMessage = (error: {
  section: Sections;
  action: AuthorizationActions;
}) => {
  switch (error.section) {
    case Sections.POSTS_PER_MONTH:
      switch (error.action) {
        default:
          return 'You have reached the maximum number of posts for your subscription. Please upgrade your subscription to add more posts.';
      }
    case Sections.CHANNEL:
      switch (error.action) {
        default:
          return 'You have reached the maximum number of channels for your subscription. Please upgrade your subscription to add more channels.';
      }
    case Sections.WEBHOOKS:
      switch (error.action) {
        default:
          return 'You have reached the maximum number of webhooks for your subscription. Please upgrade your subscription to add more webhooks.';
      }
    case Sections.VIDEOS_PER_MONTH:
      switch (error.action) {
        default:
          return 'You have reached the maximum number of generated videos for your subscription. Please upgrade your subscription to generate more videos.';
      }
    case Sections.ADMIN:
      switch (error.action) {
        default:
          return 'Only an admin of this organization can do this.';
      }
    case Sections.CLIPPING_MINUTES:
      switch (error.action) {
        default:
          return 'You have used all the clipping minutes of your subscription for this month. Please upgrade your subscription to clip more videos.';
      }
    case Sections.AUTOMATIONS:
      switch (error.action) {
        default:
          return 'Automations are not included in your subscription. Please upgrade your subscription to use automations.';
      }
    case Sections.SCHEDULE_HORIZON:
      return 'On the Free plan, you can schedule posts up to 7 days in advance. Upgrade to Pro to schedule further ahead.';
    case Sections.AUTO_FIRST_COMMENT:
      return 'Auto first comment and reply chains are Pro features. Upgrade to Pro to unlock them.';
    case Sections.BULK_UPLOAD:
      return 'Bulk media upload is a Pro feature. Upgrade to Pro to upload multiple files at once.';
    case Sections.TEAM_MEMBERS:
      return 'Team members are a Pro feature. Upgrade to Pro to invite collaborators.';
  }
};
