import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { GetOrgFromRequest } from '@gitroom/nestjs-libraries/user/org.from.request';
import { GetUserFromRequest } from '@gitroom/nestjs-libraries/user/user.from.request';
import { Organization, User } from '@prisma/client';
import { CheckPolicies } from '@gitroom/backend/services/auth/permissions/permissions.ability';
import { OrganizationService } from '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service';
import { AddTeamMemberDto } from '@gitroom/nestjs-libraries/dtos/settings/add.team.member.dto';
import { AdminAddTeamMemberDto } from '@gitroom/nestjs-libraries/dtos/settings/admin.add.team.member.dto';
import { UpdateTeamMemberRoleDto } from '@gitroom/nestjs-libraries/dtos/settings/update.team.member.role.dto';
import { OrganizationNameDto } from '@gitroom/nestjs-libraries/dtos/settings/organization-name.dto';
import { ShortlinkPreferenceDto } from '@gitroom/nestjs-libraries/dtos/settings/shortlink-preference.dto';
import { SpecialDaysDto } from '@gitroom/nestjs-libraries/dtos/settings/special-days.dto';
import { ApiTags } from '@nestjs/swagger';
import { AuthorizationActions, Sections } from '@gitroom/backend/services/auth/permissions/permission.exception.class';
import {
  ByokAiService,
  ListByokModelsPayload,
  ListByokModelsResponse,
  SaveByokAiPayload,
} from '@gitroom/nestjs-libraries/ai/byok-ai.service';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';
import { isPlanLimitsEnforced } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';

@ApiTags('Settings')
@Controller('/settings')
export class SettingsController {
  constructor(
    private _organizationService: OrganizationService,
    private _byokAiService: ByokAiService,
    private _subscriptionService: SubscriptionService
  ) {}

  @Get('/team')
  @CheckPolicies(
    [AuthorizationActions.Create, Sections.TEAM_MEMBERS],
    [AuthorizationActions.Create, Sections.ADMIN]
  )
  async getTeam(@GetOrgFromRequest() org: Organization) {
    return this._organizationService.getTeam(org.id);
  }

  @Post('/team')
  @CheckPolicies(
    [AuthorizationActions.Create, Sections.TEAM_MEMBERS],
    [AuthorizationActions.Create, Sections.ADMIN]
  )
  async inviteTeamMember(
    @GetOrgFromRequest() org: Organization,
    @GetUserFromRequest() user: User,
    @Body() body: AddTeamMemberDto
  ) {
    return this._organizationService.inviteTeamMember(org, user, body);
  }

  @Post('/team/add')
  async addTeamMember(
    @GetUserFromRequest() user: User,
    @GetOrgFromRequest() org: Organization,
    @Body() body: AdminAddTeamMemberDto
  ) {
    if (!user.isSuperAdmin) {
      throw new HttpException('Unauthorized', 400);
    }

    return this._organizationService.addTeamMemberByEmail(org, body);
  }

  @Put('/team/:id')
  @CheckPolicies(
    [AuthorizationActions.Create, Sections.TEAM_MEMBERS],
    [AuthorizationActions.Create, Sections.ADMIN]
  )
  updateTeamMemberRole(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string,
    @Body() body: UpdateTeamMemberRoleDto
  ) {
    return this._organizationService.updateTeamMemberRole(
      org,
      id,
      body.role as 'USER' | 'ADMIN'
    );
  }

  @Delete('/team/:id')
  @CheckPolicies(
    [AuthorizationActions.Create, Sections.TEAM_MEMBERS],
    [AuthorizationActions.Create, Sections.ADMIN]
  )
  deleteTeamMember(
    @GetOrgFromRequest() org: Organization,
    @Param('id') id: string
  ) {
    return this._organizationService.deleteTeamMember(org, id);
  }

  @Get('/shortlink')
  async getShortlinkPreference(@GetOrgFromRequest() org: Organization) {
    return this._organizationService.getShortlinkPreference(org.id);
  }

  @Post('/shortlink')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async updateShortlinkPreference(
    @GetOrgFromRequest() org: Organization,
    @Body() body: ShortlinkPreferenceDto
  ) {
    return this._organizationService.updateShortlinkPreference(
      org.id,
      body.shortlink
    );
  }

  @Get('/special-days')
  async getSpecialDayCountries(@GetOrgFromRequest() org: Organization) {
    return this._organizationService.getSpecialDayCountries(org.id);
  }

  @Post('/special-days')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async updateSpecialDayCountries(
    @GetOrgFromRequest() org: Organization,
    @Body() body: SpecialDaysDto
  ) {
    return this._organizationService.updateSpecialDayCountries(
      org.id,
      body.specialDayCountries
    );
  }

  @Get('/ai-provider')
  async getAiProvider(@GetOrgFromRequest() org: Organization) {
    const sub = await this._subscriptionService.getSubscriptionByOrganizationId(
      org.id
    );
    const tier =
      sub?.subscriptionTier || (!isPlanLimitsEnforced() ? 'ULTIMATE' : 'FREE');
    return this._byokAiService.getPublicConfig(org.id, tier);
  }

  @Post('/ai-provider')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async saveAiProvider(
    @GetOrgFromRequest() org: Organization,
    @Body() body: SaveByokAiPayload
  ) {
    return this._byokAiService.saveConfig(org.id, body);
  }

  @Post('/ai-provider/test')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async testAiProvider(
    @GetOrgFromRequest() org: Organization,
    @Body() body: Partial<SaveByokAiPayload>
  ) {
    return this._byokAiService.testConnection(org.id, body);
  }

  @Post('/ai-provider/models')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async listAiProviderModels(
    @GetOrgFromRequest() org: Organization,
    @Body() body: ListByokModelsPayload
  ): Promise<ListByokModelsResponse> {
    return this._byokAiService.listModels(org.id, body);
  }

  @Delete('/ai-provider')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async deleteAiProvider(@GetOrgFromRequest() org: Organization) {
    return this._byokAiService.deleteConfig(org.id);
  }

  @Get('/organization-name')
  async getOrganizationName(@GetOrgFromRequest() org: Organization) {
    return this._organizationService.getOrganizationName(org.id);
  }

  @Post('/organization-name')
  @CheckPolicies([AuthorizationActions.Create, Sections.ADMIN])
  async updateOrganizationName(
    @GetOrgFromRequest() org: Organization,
    @Body() body: OrganizationNameDto
  ) {
    return this._organizationService.updateOrganizationName(org.id, body.name);
  }
}
