import { HttpException, Injectable } from '@nestjs/common';
import { Response } from 'express';
import { Provider, User } from '@prisma/client';
import { getCookieUrlFromDomain } from '@gitroom/helpers/subdomain/subdomain.management';
import { CreateOrgUserDto } from '@gitroom/nestjs-libraries/dtos/auth/create.org.user.dto';
import { LoginUserDto } from '@gitroom/nestjs-libraries/dtos/auth/login.user.dto';
import { UsersService } from '@gitroom/nestjs-libraries/database/prisma/users/users.service';
import { OrganizationService } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service';
import { AuthService as AuthChecker } from '@gitroom/helpers/auth/auth.service';
import { AuthProviderManager } from '@gitroom/backend/services/auth/providers/providers.manager';
import dayjs from 'dayjs';
import { ForgotReturnPasswordDto } from '@gitroom/nestjs-libraries/dtos/auth/forgot-return.password.dto';
import { EmailService } from '@gitroom/nestjs-libraries/services/email.service';
import { NewsletterService } from '@gitroom/nestjs-libraries/newsletter/newsletter.service';
import { AttributionService } from '@gitroom/nestjs-libraries/services/attribution/attribution.service';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { TrackService } from '@gitroom/nestjs-libraries/track/track.service';
import { TrackEnum } from '@gitroom/nestjs-libraries/user/track.enum';

@Injectable()
export class AuthService {
  constructor(
    private _userService: UsersService,
    private _organizationService: OrganizationService,
    private _emailService: EmailService,
    private _providerManager: AuthProviderManager,
    private _attributionService: AttributionService,
    private _trackService: TrackService
  ) {}
  async canRegister(provider: string) {
    if (
      process.env.DISABLE_REGISTRATION !== 'true' ||
      provider === Provider.GENERIC
    ) {
      return true;
    }

    return (await this._organizationService.getCount()) === 0;
  }

  async routeAuth(
    provider: Provider,
    body: CreateOrgUserDto | LoginUserDto,
    ip: string,
    userAgent: string,
    addToOrg?: boolean | { orgId: string; role: 'USER' | 'ADMIN'; id: string },
    pixel?: ReturnType<TrackService['identify']>
  ) {
    if (provider === Provider.LOCAL) {
      if (process.env.DISALLOW_PLUS && body.email.includes('+')) {
        throw new Error('Email with plus sign is not allowed');
      }
      if (body instanceof CreateOrgUserDto) {
        body.email = body.email.toLowerCase();
      }
      const user = await this._userService.getUserByEmail(body.email);
      if (body instanceof CreateOrgUserDto) {
        if (user) {
          throw new Error('Email already exists');
        }

        if (!(await this.canRegister(provider))) {
          throw new Error('Registration is disabled');
        }

        if (addToOrg && typeof addToOrg !== 'boolean') {
          const invited =
            await this._organizationService.createInvitedUserInOrg(
              body,
              ip,
              userAgent,
              addToOrg
            );
          if (invited) {
            this._attributionService
              .lead(invited.user, body.attribution)
              .catch((err) => {});
            this.trackRegistration(invited.user, ip, userAgent, pixel);
            const obj = {
              addedOrg: invited.userOrganization,
              jwt: await this.jwt(invited.user),
            };
            await this._emailService.sendEmailSync(
              body.email,
              'Activate your account',
              `Click <a href="${process.env.FRONTEND_URL}/auth/activate/${obj.jwt}">here</a> to activate your account`
            );
            return obj;
          }
        }

        const create = await this._organizationService.createOrgAndUser(
          body,
          ip,
          userAgent
        );

        this._attributionService
          .lead(create.users[0].user, body.attribution)
          .catch((err) => {});

        this.trackRegistration(create.users[0].user, ip, userAgent, pixel);

        const addedOrg =
          addToOrg && typeof addToOrg !== 'boolean'
            ? await this._organizationService.addUserToOrg(
                create.users[0].user.id,
                addToOrg.id,
                addToOrg.orgId,
                addToOrg.role
              )
            : false;

        const obj = { addedOrg, jwt: await this.jwt(create.users[0].user) };
        await this._emailService.sendEmailSync(
          body.email,
          'Activate your account',
          `Click <a href="${process.env.FRONTEND_URL}/auth/activate/${obj.jwt}">here</a> to activate your account`
        );
        return obj;
      }

      if (!user || !AuthChecker.comparePassword(body.password, user.password)) {
        throw new Error('Invalid user name or password');
      }

      // Existing user logging in with a valid team invite: join the inviting
      // org. Done BEFORE the activation gate on purpose, so a not-yet-activated
      // user still gets the membership recorded -- the same model as a brand-new
      // signup via invite, which is also added to the org while still
      // unactivated. Activation remains required to actually use it: the throw
      // below (and the auth middleware) keep an unactivated user out until they
      // verify their email.
      const addedOrg =
        addToOrg && typeof addToOrg !== 'boolean'
          ? await this._organizationService.addUserToOrg(
              user.id,
              addToOrg.id,
              addToOrg.orgId,
              addToOrg.role
            )
          : false;

      if (!user.activated) {
        throw new Error('User is not activated');
      }

      return { addedOrg, jwt: await this.jwt(user) };
    }

    const { user, joinedOrg, skipJoin } = await this.loginOrRegisterProvider(
      provider,
      body as CreateOrgUserDto,
      ip,
      userAgent,
      pixel,
      addToOrg
    );

    const addedOrg = skipJoin
      ? joinedOrg || false
      : addToOrg && typeof addToOrg !== 'boolean'
      ? await this._organizationService.addUserToOrg(
          user.id,
          addToOrg.id,
          addToOrg.orgId,
          addToOrg.role
        )
      : false;
    return { addedOrg, jwt: await this.jwt(user) };
  }

  // Handles the `org` invite token cookie at an auth event (register/login/
  // oauth). The token is single-use: if it was expired/invalid, flag it so the
  // frontend can show an "invitation expired" toast to the (late) invitee; then
  // always clear the cookie so it can't leak to the next user who signs in on
  // the same browser (e.g. the inviting org owner).
  public consumeOrgInviteCookie(
    orgCookie: string | undefined,
    getOrgFromCookie: ReturnType<AuthService['getOrgFromCookie']>,
    response: Response
  ) {
    if (!orgCookie) {
      return;
    }

    if (!getOrgFromCookie) {
      response.cookie('invitation', 'expired', {
        domain: getCookieUrlFromDomain(process.env.FRONTEND_URL!),
        ...(!process.env.NOT_SECURED
          ? {
              secure: true,
              sameSite: 'none',
            }
          : {}),
        expires: dayjs().add(1, 'day').toDate(),
      });
    }

    response.clearCookie('org', {
      ...(!process.env.NOT_SECURED
        ? {
            path: '/',
            domain: getCookieUrlFromDomain(process.env.FRONTEND_URL!),
          }
        : {}),
    });
  }

  public getOrgFromCookie(cookie?: string) {
    if (!cookie) {
      return false;
    }

    try {
      const getOrg: any = AuthChecker.verifyJWT(cookie);
      if (
        typeof getOrg.orgId !== 'string' ||
        typeof getOrg.id !== 'string' ||
        !['USER', 'ADMIN'].includes(getOrg.role) ||
        !getOrg.timeLimit ||
        dayjs(getOrg.timeLimit).isBefore(dayjs())
      ) {
        return false;
      }

      return getOrg as {
        email: string;
        role: 'USER' | 'ADMIN';
        orgId: string;
        id: string;
      };
    } catch (err) {
      return false;
    }
  }

  private async loginOrRegisterProvider(
    provider: Provider,
    body: CreateOrgUserDto,
    ip: string,
    userAgent: string,
    pixel?: ReturnType<TrackService['identify']>,
    addToOrg?: boolean | { orgId: string; role: 'USER' | 'ADMIN'; id: string }
  ) {
    const providerInstance = this._providerManager.getProvider(provider);
    const providerToken = await this.loadProviderToken(
      provider,
      body.providerToken
    );
    const providerUser = await providerInstance.getUser(providerToken);

    if (!providerUser) {
      throw new Error('Invalid provider token');
    }

    const user = await this._userService.getUserByProvider(
      providerUser.id,
      provider
    );
    if (user) {
      return { user, skipJoin: false };
    }

    if (!(await this.canRegister(provider))) {
      throw new Error('Registration is disabled');
    }

    if (addToOrg && typeof addToOrg !== 'boolean') {
      const invited = await this._organizationService.createInvitedUserInOrg(
        {
          company: body.company,
          email: providerUser.email,
          password: '',
          provider,
          providerId: providerUser.id,
          datafast_visitor_id: body.datafast_visitor_id,
        },
        ip,
        userAgent,
        addToOrg
      );

      if (invited) {
        this._track(
          'register',
          providerUser.email,
          body.datafast_visitor_id
        ).catch((err) => {});

        this._attributionService
          .lead(invited.user, body.attribution)
          .catch((err) => {});

        this.trackRegistration(invited.user, ip, userAgent, pixel);

        await NewsletterService.register(providerUser.email);

        try {
          if (providerInstance?.postRegistration) {
            await providerInstance.postRegistration(providerToken, invited.id);
          }
        } catch (err) {
          // Don't fail registration if postRegistration fails
        }

        return {
          user: invited.user,
          joinedOrg: invited.userOrganization,
          skipJoin: true,
        };
      }
    }

    const create = await this._organizationService.createOrgAndUser(
      {
        company: body.company,
        email: providerUser.email,
        password: '',
        provider,
        providerId: providerUser.id,
        datafast_visitor_id: body.datafast_visitor_id,
      },
      ip,
      userAgent
    );

    this._track('register', providerUser.email, body.datafast_visitor_id).catch(
      (err) => {}
    );

    this._attributionService
      .lead(create.users[0].user, body.attribution)
      .catch((err) => {});

    this.trackRegistration(create.users[0].user, ip, userAgent, pixel);

    await NewsletterService.register(providerUser.email);

    try {
      if (providerInstance?.postRegistration) {
        await providerInstance.postRegistration(providerToken, create.id);
      }
    } catch (err) {
      // Don't fail registration if postRegistration fails
    }

    return { user: create.users[0].user, skipJoin: false };
  }

  private async storeProviderToken(provider: string, token: string) {
    const id = makeSecureId(64);
    await ioRedis.set(`providerToken:${provider}:${id}`, token, 'EX', 3600);
    return id;
  }

  private async loadProviderToken(provider: string, id: string) {
    const token = await ioRedis.get(`providerToken:${provider}:${id}`);
    if (!token) {
      throw new Error('Invalid provider token');
    }

    return token;
  }

  private async _track(
    name: string,
    email: string,
    datafast_visitor_id: string
  ) {
    if (email && datafast_visitor_id && process.env.DATAFAST_API_KEY) {
      try {
        await fetch('https://datafa.st/api/v1/goals', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.DATAFAST_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            datafast_visitor_id: datafast_visitor_id,
            name: name,
            metadata: {
              email,
            },
          }),
        });
      } catch (err) {}
    }
  }

  // The web app's sign-up goes to the ads platforms from here, where the user
  // (and the email every platform matches with) exists, with the event id the
  // browser pixels get in the response
  private trackRegistration(
    user: User,
    ip: string,
    userAgent: string,
    pixel?: ReturnType<TrackService['identify']>
  ) {
    if (!pixel) {
      return;
    }

    this._trackService
      .track({
        eventId: pixel.uniqueId,
        event: TrackEnum.CompleteRegistration,
        ip,
        userAgent,
        user,
        identifiers: pixel.identifiers,
      })
      .catch((err) => {});
  }

  async forgot(email: string) {
    const user = await this._userService.getUserByEmail(email);
    if (!user || user.providerName !== Provider.LOCAL) {
      return false;
    }

    const resetValues = AuthChecker.signJWT(
      {
        id: user.id,
        expires: dayjs().add(20, 'minutes').format('YYYY-MM-DD HH:mm:ss'),
      },
      // it carries the user id, so it is only good for as long as the link
      { expiresIn: '20m' }
    );

    const resetUrl = `${process.env.FRONTEND_URL}/auth/forgot/${resetValues}`;
    await this._emailService.sendEmailSync(
      user.email,
      'Postla — Şifre Sıfırlama',
      `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; color: #111827;">
        <h2 style="margin: 0 0 12px; font-size: 20px; color: #0f172a;">Postla Şifre Sıfırlama</h2>
        <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: #334155;">
          Hesabınız için şifre sıfırlama talebinde bulundunuz. Yeni şifrenizi belirlemek için aşağıdaki butona tıklayın:
        </p>
        <p style="margin: 0 0 20px;">
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 22px; background-color: #10b981; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px;">
            Şifremi Sıfırla
          </a>
        </p>
        <p style="margin: 0 0 10px; font-size: 12px; color: #64748b;">
          Bu bağlantı güvenlik nedeniyle <strong>20 dakika</strong> sonra geçerliliğini yitirir. Bu talebi siz yapmadıysanız bu e-postayı görmezden gelebilirsiniz.
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8; word-break: break-all;">
          Buton çalışmazsa bağlantıyı tarayıcınıza yapıştırın: <a href="${resetUrl}" style="color: #0d9488;">${resetUrl}</a>
        </p>
      </div>`
    );
  }

  async forgotReturn(body: ForgotReturnPasswordDto) {
    let user: { id: string; expires: string };
    try {
      user = AuthChecker.verifyJWT(body.token) as typeof user;
    } catch {
      // an expired (or forged) link
      return false;
    }

    if (typeof user.id !== 'string' || dayjs(user.expires).isBefore(dayjs())) {
      return false;
    }

    // a link is used once: the reset it makes ends the links sent before it
    const getUser = await this._userService.getUserById(user.id);
    if (
      !getUser ||
      AuthChecker.issuedBefore(user, getUser.sessionsValidAfter)
    ) {
      return false;
    }

    return this._userService.updatePassword(user.id, body.password);
  }

  async activate(code: string, tracking: string) {
    const user = AuthChecker.verifyJWT(code) as {
      id: string;
      activated: boolean;
      email: string;
    };
    if (user.id && !user.activated) {
      const getUserAgain = await this._userService.getUserByEmail(user.email);
      if (getUserAgain.activated) {
        return false;
      }
      await this._userService.activateUser(user.id);
      user.activated = true;
      this._track('register', user.email, tracking).catch((err) => {});
      await NewsletterService.register(user.email);
      return this.jwt(user as any);
    }

    return false;
  }

  async resendActivationEmail(email: string) {
    const user = await this._userService.getUserByEmail(email);

    if (!user) {
      throw new Error('User not found');
    }

    if (user.activated) {
      throw new Error('Account is already activated');
    }

    const jwt = await this.jwt(user);

    await this._emailService.sendEmailSync(
      user.email,
      'Activate your account',
      `Click <a href="${process.env.FRONTEND_URL}/auth/activate/${jwt}">here</a> to activate your account`
    );

    return true;
  }

  oauthLink(provider: string, query?: any) {
    const providerInstance = this._providerManager.getProvider(provider);
    return providerInstance.generateLink(query);
  }

  async checkExists(
    provider: string,
    code: string,
    redirectUri?: string,
    state?: string,
    stateCookie?: string,
    addToOrg?: boolean | { orgId: string; role: 'USER' | 'ADMIN'; id: string }
  ) {
    // the mobile app passes redirect_uri and keeps no cookies, the web flow
    // never passes it, so the state nonce is only enforced for the web flow
    if (
      !process.env.NOT_SECURED &&
      !redirectUri &&
      (!state || state !== stateCookie)
    ) {
      throw new HttpException('Invalid state', 400);
    }

    const providerInstance = this._providerManager.getProvider(provider);
    const token = await providerInstance
      .getToken(code, redirectUri)
      .catch((err) => {
        if (String(err?.message).includes('invalid_grant')) {
          throw new HttpException(
            'Invalid or expired authorization code',
            400
          );
        }
        throw err;
      });
    const user = await providerInstance.getUser(token);
    if (!user) {
      throw new HttpException('Invalid user', 400);
    }
    const checkExists = await this._userService.getUserByProvider(
      user.id,
      provider as Provider
    );
    if (checkExists) {
      // Existing user signing in via OAuth while holding a valid team invite.
      // This path bypasses routeAuth, so join the inviting org here too (OAuth
      // accounts are always activated, so there is no activation gate to clear).
      const addedOrg =
        addToOrg && typeof addToOrg !== 'boolean'
          ? await this._organizationService.addUserToOrg(
              checkExists.id,
              addToOrg.id,
              addToOrg.orgId,
              addToOrg.role
            )
          : false;
      return { jwt: await this.jwt(checkExists), addedOrg };
    }

    return { token: await this.storeProviderToken(provider, token) };
  }

  private async jwt(user: User) {
    if (user.password) {
      delete user.password;
    }

    // a user read back from a token (activation) still has its times, the
    // new token gets its own
    const { iat, exp, ...payload } = user as User & {
      iat?: number;
      exp?: number;
    };

    // as long as the auth cookie lives
    return AuthChecker.signJWT(payload, { expiresIn: '365d' });
  }
}
