import {
  AuthTokenDetails,
  AutomationComment,
  AutomationEvent,
  AutomationWebhookRequest,
  PendingCheckResponse,
  PostDetails,
  PostResponse,
  SocialProvider,
} from '@gitroom/nestjs-libraries/integrations/social/social.integrations.interface';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { timer } from '@gitroom/helpers/utils/timer';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import dayjs from 'dayjs';
import {
  BadBody,
  Disconnect,
  NotEnoughScopes,
  SocialAbstract,
  ValidityMedia,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import {
  ZERNIO_ERROR_PREFIX,
  ZernioApiError,
  ZernioInstagramPlatformData,
  ZernioMediaItem,
  extractZernioAccountId,
  extractZernioScopes,
  formatZernioToken,
  isZernioInstagramActive,
  isZernioToken,
  zernioAnalytics,
  zernioAutomationDm,
  zernioAutomationReply,
  zernioClient,
  zernioCommentExists,
  zernioEnsureAutomationWebhook,
  zernioGrantedScopes,
  zernioPostAnalytics,
} from '@gitroom/nestjs-libraries/integrations/social/zernio.client';
import { InstagramDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/instagram.dto';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { META_GRAPH_API_VERSION } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';
import { Integration } from '@prisma/client';
import { Rules } from '@gitroom/nestjs-libraries/chat/rules.description.decorator';
import {
  AutomationAction,
  requestedScopes,
} from '@gitroom/nestjs-libraries/integrations/automation.decorator';

const instagramProvider = new InstagramProvider();

@Rules(
  [
    "Instagram should have at least one attachment, if it's a story, it can have only one picture.",
    'If the content of the post (text, pictures or video) was made with AI, ask the user if they want to mark it as AI, and set made_with_ai to true only when they say yes.',
  ].join(' ')
)
export class InstagramStandaloneProvider
  extends SocialAbstract
  implements SocialProvider
{
  identifier = 'instagram-standalone';
  name = 'Instagram\n(Standalone)';
  // one Instagram webhook callback per Meta app, for both logins
  automationWebhookGroup = 'instagram';
  isBetweenSteps = false;
  refreshCron = true;
  scopes = [
    'instagram_business_basic',
    'instagram_business_content_publish',
    'instagram_business_manage_comments',
    'instagram_business_manage_insights',
  ];
  // automations: private replies to comments
  optionalScopes = ['instagram_business_manage_messages'];
  override maxConcurrentJob = 200; // Instagram standalone has stricter limits
  dto = InstagramDto;

  editor = 'normal' as const;
  override maxVideoBytes(
    additionalSettings: any[],
    settings: any,
    mediaCount: number
  ) {
    return instagramProvider.maxVideoBytes(
      additionalSettings,
      settings,
      mediaCount
    );
  }

  maxLength() {
    return 2200;
  }

  override async checkValidity(
    [firstPost]: Array<ValidityMedia[]>,
    settings: any
  ): Promise<string | true> {
    if (!firstPost?.length) {
      return 'Should have at least one media';
    }
    if (firstPost.length > 20) {
      return 'Instagram carousel only supports up to 20 media attachments';
    }
    if (this.assetBoolean(settings?.is_trial_reel)) {
      if ((firstPost?.length ?? 0) > 1) {
        return 'Trial Reels can only have one video';
      }
      const hasVideo = firstPost?.some(
        (f) => (f?.path?.indexOf?.('mp4') ?? -1) > -1
      );
      if (!hasVideo) {
        return 'Trial Reels must be a video';
      }
    }
    if (firstPost?.some((f) => (f?.alt?.length ?? 0) > 1000)) {
      return 'Instagram alt text can be up to 1000 characters';
    }
    return true;
  }

  public override handleErrors(
    body: string,
    status: number
  ):
    | {
        type: 'refresh-token' | 'bad-body' | 'retry' | 'disconnect';
        value: string;
      }
    | undefined {
    return instagramProvider.handleErrors(body, status);
  }

  async refreshToken(refresh_token: string): Promise<AuthTokenDetails> {
    if (isZernioToken(refresh_token)) {
      const accountId = extractZernioAccountId(refresh_token);
      const account = await zernioClient.getAccount(accountId);
      if (!account || account.isActive === false || account.needsReconnection) {
        throw new Disconnect(
          this.identifier,
          JSON.stringify(account || {}),
          Buffer.from('{}'),
          'Instagram account needs reconnection'
        );
      }

      const cleanUsername = (account.username || '').replace(/^@/, '');
      const scopes = extractZernioScopes(account, this.identifier);
      return {
        id: account.platformUserId || account._id,
        name: account.displayName || cleanUsername || 'Instagram',
        accessToken: formatZernioToken(account._id),
        refreshToken: formatZernioToken(account._id),
        expiresIn: 365 * 24 * 60 * 60,
        picture: account.profilePicture || '',
        username: cleanUsername,
        ...(scopes.length ? { scopes } : {}),
      };
    }

    const { access_token } = await (
      await fetch(
        `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${refresh_token}`
      )
    ).json();

    const {
      user_id,
      name,
      username,
      profile_picture_url = '',
    } = await (
      await fetch(
        `https://graph.instagram.com/${META_GRAPH_API_VERSION}/me?fields=user_id,username,name,profile_picture_url&access_token=${access_token}`
      )
    ).json();

    return {
      id: user_id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: profile_picture_url || '',
      username,
    };
  }

  async generateAuthUrl() {
    if (isZernioInstagramActive()) {
      const state = makeSecureId(6);
      const codeVerifier = makeSecureId(10);
      const frontendBase = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
      const redirectUrl = `${frontendBase}/integrations/social/instagram-standalone?state=${state}`;
      const { authUrl } = await zernioClient.getConnectUrl(
        'instagram',
        redirectUrl
      );
      return {
        url: authUrl,
        codeVerifier,
        state,
      };
    }

    const state = makeSecureId(6);
    return {
      url:
        `https://www.instagram.com/oauth/authorize?enable_fb_login=0&client_id=${
          process.env.INSTAGRAM_APP_ID
        }&redirect_uri=${encodeURIComponent(
          `${
            process?.env.FRONTEND_URL?.indexOf('https') == -1
              ? `https://redirectmeto.com/${process?.env.FRONTEND_URL}`
              : `${process?.env.FRONTEND_URL}`
          }/integrations/social/instagram-standalone`
        )}&response_type=code&scope=${encodeURIComponent(
          requestedScopes(this).join(',')
        )}` + `&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params: {
    code: string;
    codeVerifier: string;
    refresh: string;
  }) {
    if (params.code?.startsWith(ZERNIO_ERROR_PREFIX)) {
      const reason =
        params.code.slice(ZERNIO_ERROR_PREFIX.length) ||
        'Instagram connection failed';
      throw new NotEnoughScopes(`Instagram connection failed: ${reason}`);
    }

    if (isZernioToken(params.code)) {
      const accountId = extractZernioAccountId(params.code);
      const account = await zernioClient.getAccount(accountId);
      if (!account || account.isActive === false) {
        throw new NotEnoughScopes('Connected Instagram account is not active');
      }

      const cleanUsername = (account.username || '').replace(/^@/, '');
      const scopes = extractZernioScopes(account, this.identifier);
      return {
        id: account.platformUserId || account._id,
        name: account.displayName || cleanUsername || 'Instagram',
        accessToken: formatZernioToken(account._id),
        refreshToken: formatZernioToken(account._id),
        expiresIn: 365 * 24 * 60 * 60,
        picture: account.profilePicture || '',
        username: cleanUsername,
        ...(scopes.length ? { scopes } : {}),
      };
    }

    const formData = new FormData();
    formData.append('client_id', process.env.INSTAGRAM_APP_ID!);
    formData.append('client_secret', process.env.INSTAGRAM_APP_SECRET!);
    formData.append('grant_type', 'authorization_code');
    formData.append(
      'redirect_uri',
      `${
        process?.env.FRONTEND_URL?.indexOf('https') == -1
          ? `https://redirectmeto.com/${process?.env.FRONTEND_URL}`
          : `${process?.env.FRONTEND_URL}`
      }/integrations/social/instagram-standalone`
    );
    formData.append('code', params.code);

    const getAccessToken = await (
      await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        body: formData,
      })
    ).json();

    if (!getAccessToken.access_token) {
      console.error(
        'Instagram standalone token exchange failed:',
        JSON.stringify(getAccessToken)
      );
      throw new Error(
        getAccessToken.error_message || 'Instagram token exchange failed'
      );
    }

    const { access_token, expires_in, ...all } = await (
      await fetch(
        'https://graph.instagram.com/access_token' +
          '?grant_type=ig_exchange_token' +
          `&client_id=${process.env.INSTAGRAM_APP_ID}` +
          `&client_secret=${process.env.INSTAGRAM_APP_SECRET}` +
          `&access_token=${getAccessToken.access_token}`
      )
    ).json();

    try {
      this.checkScopes(this.scopes, getAccessToken.permissions);
    } catch (err) {
      const { access_token: shortLivedToken, ...exchange } = getAccessToken;
      let me: string | undefined;
      try {
        me = !access_token
          ? undefined
          : await (
              await fetch(
                `https://graph.instagram.com/${META_GRAPH_API_VERSION}/me?fields=user_id,username&access_token=${access_token}`
              )
            ).text();
      } catch (e) {
        me = String(e);
      }
      console.error(
        'Instagram standalone scope check failed:',
        JSON.stringify({
          ...exchange,
          longLived: { hasToken: !!access_token, expires_in, ...all },
          me,
        })
      );
      throw err;
    }

    const { user_id, name, username, profile_picture_url } = await (
      await fetch(
        `https://graph.instagram.com/${META_GRAPH_API_VERSION}/me?fields=user_id,username,name,profile_picture_url&access_token=${access_token}`
      )
    ).json();

    return {
      id: user_id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: profile_picture_url,
      username,
      scopes: Array.isArray(getAccessToken.permissions)
        ? getAccessToken.permissions
        : String(getAccessToken.permissions || '')
            .split(',')
            .filter(Boolean),
    };
  }

  private normalizeMediaUrl(url: string): string {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    const base = (
      process.env.MAIN_URL ||
      process.env.FRONTEND_URL ||
      ''
    ).replace(/\/$/, '');
    return `${base}${url.startsWith('/') ? url : `/${url}`}`;
  }

  private getZernioFallbackUrl(integration: Integration): string {
    const username = integration.profile?.replace(/^@/, '');
    return username
      ? `https://www.instagram.com/${username}/`
      : 'https://www.instagram.com/';
  }

  private async publishViaZernio(
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    const accountId = extractZernioAccountId(accessToken);
    const [post] = postDetails;

    const mediaItems: ZernioMediaItem[] = (post.media || []).map((m) => {
      const url = this.normalizeMediaUrl(m.path);
      const isVideo = hasExtension(url, 'mp4') || hasExtension(url, 'mov');
      return {
        type: isVideo ? 'video' : 'image',
        url,
        ...(m.alt && !isVideo ? { altText: m.alt } : {}),
        ...(m.thumbnail && isVideo
          ? { thumbnail: this.normalizeMediaUrl(m.thumbnail) }
          : {}),
      };
    });

    const platformSpecificData: ZernioInstagramPlatformData = {};
    if (post.settings?.post_type === 'story') {
      platformSpecificData.contentType = 'story';
    } else {
      if (typeof post.settings?.share_to_feed === 'boolean') {
        platformSpecificData.shareToFeed = post.settings.share_to_feed;
      }
      if (
        Array.isArray(post.settings?.collaborators) &&
        post.settings.collaborators.length
      ) {
        const collaborators = post.settings.collaborators
          .map((c) => c?.label?.trim().replace(/^@/, ''))
          .filter(Boolean)
          .slice(0, 3);
        if (collaborators.length) {
          platformSpecificData.collaborators = collaborators;
        }
      }
      if (this.assetBoolean(post.settings?.is_trial_reel)) {
        platformSpecificData.trialParams = {
          graduationStrategy: post.settings.graduation_strategy || 'MANUAL',
        };
      }
    }

    const { status, data, rawBody } = await zernioClient.createPost(
      {
        content: post.message || '',
        mediaItems,
        platforms: [
          {
            platform: 'instagram',
            accountId,
            ...(Object.keys(platformSpecificData).length
              ? { platformSpecificData }
              : {}),
          },
        ],
        publishNow: true,
      },
      `postla-${post.id}`
    );

    if (
      (status === 403 && data?.code === 'ACCOUNT_DISCONNECTED') ||
      (status === 404 && data?.code === 'account_not_found')
    ) {
      throw new Disconnect(
        this.identifier,
        rawBody,
        Buffer.from('{}'),
        data?.error || 'Instagram account disconnected, please reconnect'
      );
    }

    if (status >= 400) {
      throw new BadBody(
        this.identifier,
        rawBody,
        Buffer.from('{}'),
        data?.error ||
          data?.message ||
          `Zernio Instagram publish failed (HTTP ${status})`
      );
    }

    const igResult =
      data?.post?.platforms?.find((p) => p.platform === 'instagram') ||
      data?.post?.platforms?.[0];
    const fallbackUrl = this.getZernioFallbackUrl(integration);

    if (
      igResult?.status === 'published' ||
      data?.post?.status === 'published'
    ) {
      return [
        {
          id: post.id,
          postId: igResult?.platformPostId || data?.post?._id || '',
          releaseURL: igResult?.platformPostUrl || fallbackUrl,
          status: 'published',
        },
      ];
    }

    if (
      data?.post?._id &&
      (igResult?.status === 'pending' ||
        data?.post?.status === 'scheduled' ||
        data?.post?.status === 'publishing')
    ) {
      return [
        {
          id: post.id,
          postId: '',
          releaseURL: '',
          status: 'pending',
          pendingData: {
            zernio: true,
            zernioPostId: data.post._id,
            accountId,
          },
        },
      ];
    }

    throw new BadBody(
      this.identifier,
      rawBody,
      Buffer.from('{}'),
      igResult?.errorMessage ||
        data?.error ||
        data?.message ||
        'Instagram publish failed'
    );
  }

  async post(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration,
    progress?: (response: PostResponse) => Promise<unknown> | unknown
  ): Promise<PostResponse[]> {
    if (isZernioToken(accessToken)) {
      const res = await this.publishViaZernio(
        accessToken,
        postDetails,
        integration
      );
      if (res[0].status === 'published') {
        await progress?.(res[0]);
        return res;
      }

      if (res[0].status === 'pending' && res[0].pendingData) {
        let pendingData = res[0].pendingData;
        for (let i = 0; i < 12; i++) {
          await timer(5000);
          const check = await this.checkPostStatus(
            accessToken,
            pendingData,
            integration
          );
          if (check.status === 'completed') {
            const published: PostResponse = {
              id: res[0].id,
              postId: check.postId,
              releaseURL: check.releaseURL,
              status: 'published',
            };
            await progress?.(published);
            return [published];
          }
          pendingData = check.pendingData;
        }
        throw new BadBody(
          this.identifier,
          '{}',
          Buffer.from('{}'),
          'Instagram post is still processing via Zernio'
        );
      }

      return res;
    }

    return instagramProvider.post(
      id,
      accessToken,
      postDetails,
      integration,
      progress,
      'graph.instagram.com'
    );
  }

  async postPending(
    id: string,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    if (isZernioToken(accessToken)) {
      return this.publishViaZernio(accessToken, postDetails, integration);
    }

    return instagramProvider.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.instagram.com'
    );
  }

  // the graph domain travels inside pendingData, so these are pure delegations
  override async checkPostStatus(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ): Promise<PendingCheckResponse> {
    if (pendingData?.zernio && pendingData?.zernioPostId) {
      const { status, data, rawBody } = await zernioClient.getPost(
        pendingData.zernioPostId
      );
      if (status >= 400) {
        throw new BadBody(
          this.identifier,
          rawBody,
          Buffer.from('{}'),
          data?.error ||
            data?.message ||
            'Failed to check Zernio Instagram post status'
        );
      }

      const igResult =
        data?.post?.platforms?.find((p) => p.platform === 'instagram') ||
        data?.post?.platforms?.[0];

      if (
        igResult?.status === 'published' ||
        data?.post?.status === 'published'
      ) {
        return {
          status: 'completed',
          postId: igResult?.platformPostId || pendingData.zernioPostId,
          releaseURL:
            igResult?.platformPostUrl ||
            this.getZernioFallbackUrl(integration),
        };
      }

      if (igResult?.status === 'failed' || data?.post?.status === 'failed') {
        throw new BadBody(
          this.identifier,
          rawBody,
          Buffer.from('{}'),
          igResult?.errorMessage ||
            data?.error ||
            data?.message ||
            'Instagram publishing failed'
        );
      }

      return { status: 'pending', pendingData };
    }

    return instagramProvider.checkPostStatus(
      accessToken,
      pendingData,
      integration
    );
  }

  override async finalizePost(
    accessToken: string,
    pendingData: any,
    integration: Integration
  ): Promise<PendingCheckResponse> {
    if (pendingData?.zernio) {
      return this.checkPostStatus(accessToken, pendingData, integration);
    }

    return instagramProvider.finalizePost(
      accessToken,
      pendingData,
      integration
    );
  }

  async comment(
    id: string,
    postId: string,
    lastCommentId: string | undefined,
    accessToken: string,
    postDetails: PostDetails<InstagramDto>[],
    integration: Integration
  ): Promise<PostResponse[]> {
    if (isZernioToken(accessToken)) {
      const accountId = extractZernioAccountId(accessToken);
      const [commentPost] = postDetails;
      try {
        const { commentId } = await zernioClient.createComment(
          postId,
          accountId,
          commentPost.message,
          `postla-comment-${commentPost.id}`
        );
        return [
          {
            id: commentPost.id,
            postId: commentId || '',
            releaseURL: this.getZernioFallbackUrl(integration),
            status: 'published',
          },
        ];
      } catch (err) {
        if (
          err instanceof ZernioApiError &&
          err.status === 403 &&
          err.code === 'ACCOUNT_DISCONNECTED'
        ) {
          throw new Disconnect(
            this.identifier,
            err.rawBody,
            Buffer.from('{}'),
            err.message
          );
        }
        throw new BadBody(
          this.identifier,
          err instanceof ZernioApiError ? err.rawBody : '{}',
          Buffer.from('{}'),
          err instanceof Error ? err.message : 'Instagram comment failed'
        );
      }
    }

    return instagramProvider.comment(
      id,
      postId,
      lastCommentId,
      accessToken,
      postDetails,
      integration,
      'graph.instagram.com'
    );
  }

  analyticsDays() {
    return [7, 30];
  }

  async analytics(id: string, accessToken: string, date: number, offset = 0) {
    if (isZernioToken(accessToken)) {
      return zernioAnalytics(accessToken, date, offset);
    }

    return instagramProvider.analytics(
      id,
      accessToken,
      date,
      offset,
      'graph.instagram.com'
    );
  }

  async postAnalytics(
    integrationId: string,
    accessToken: string,
    postId: string,
    date: number,
    integration?: Integration
  ) {
    if (isZernioToken(accessToken)) {
      return zernioPostAnalytics(accessToken, postId);
    }

    return instagramProvider.postAnalytics(
      integrationId,
      accessToken,
      postId,
      date,
      integration,
      'graph.instagram.com'
    );
  }

  async grantedScopes(integration: Integration) {
    if (isZernioToken(integration.token)) {
      return zernioGrantedScopes(integration.token, this.identifier);
    }

    return [];
  }

  async automationVerification(request: AutomationWebhookRequest) {
    return instagramProvider.automationVerification(
      request,
      process.env.INSTAGRAM_APP_SECRET
    );
  }

  automationEvents(payload: any): AutomationEvent[] {
    return instagramProvider.automationEvents(payload);
  }

  async subscribeToAutomations(integration: Integration) {
    if (isZernioToken(integration.token)) {
      await zernioEnsureAutomationWebhook();
      return;
    }

    return instagramProvider.subscribeToAutomations(
      integration,
      'graph.instagram.com',
      ['comments', 'messages'],
      process.env.INSTAGRAM_APP_ID
    );
  }

  async automationCommentExists(
    integration: Integration,
    comment: AutomationComment
  ) {
    if (isZernioToken(integration.token)) {
      return zernioCommentExists(integration.token, comment);
    }

    return instagramProvider.automationCommentExists(
      integration,
      comment,
      'graph.instagram.com'
    );
  }

  @AutomationAction({
    type: 'reply',
    title: 'Reply to the comment',
    description: 'A public reply under the comment',
    scopes: ['instagram_business_manage_comments'],
    maxLength: 2200,
    linksClickable: false,
  })
  async automationReply(
    integration: Integration,
    comment: AutomationComment,
    message: string
  ) {
    if (isZernioToken(integration.token)) {
      return zernioAutomationReply(integration.token, comment, message);
    }

    return instagramProvider.automationReply(
      integration,
      comment,
      message,
      'graph.instagram.com'
    );
  }

  @AutomationAction({
    type: 'dm',
    title: 'Send a DM',
    description: 'A private message to the person who commented',
    scopes: ['instagram_business_manage_messages'],
    maxLength: 1000,
    linksClickable: true,
  })
  async automationDm(
    integration: Integration,
    comment: AutomationComment,
    message: string
  ) {
    if (isZernioToken(integration.token)) {
      return zernioAutomationDm(integration.token, comment, message);
    }

    return instagramProvider.automationDm(
      integration,
      comment,
      message,
      'graph.instagram.com'
    );
  }
}
