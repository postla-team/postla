'use client';

import {
  AddProviderButton,
  CustomVariables,
  useExtensionConnect,
} from '@gitroom/frontend/components/launches/add.provider.component';
import { FC, MouseEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { capitalize, groupBy, orderBy } from 'lodash';
import {
  CalendarWeekProvider,
  useCalendar,
} from '@gitroom/frontend/components/launches/calendar.context';
import { Filters } from '@gitroom/frontend/components/launches/filters';
import { SpecialDayBanner } from '@gitroom/frontend/components/launches/special.day.banner';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { LoadingComponent } from '@gitroom/frontend/components/layout/loading';
import clsx from 'clsx';
import { useUser } from '../layout/user.context';
import { Menu } from '@gitroom/frontend/components/launches/menu/menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { Integration } from '@prisma/client';
import ImageWithFallback from '@gitroom/react/helpers/image.with.fallback';
import {
  isBrandMark,
  PlatformIcon,
} from '@gitroom/frontend/components/ui/platform.icon.component';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useFireEvents } from '@gitroom/helpers/utils/use.fire.events';
import { Calendar } from './calendar';
import { useDrag, useDrop } from 'react-dnd';
import { DNDProvider } from '@gitroom/frontend/components/launches/helpers/dnd.provider';
import { GeneratorComponent } from './generator/generator';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { NewPost } from '@gitroom/frontend/components/launches/new.post';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useIntegrationList } from '@gitroom/frontend/components/launches/helpers/use.integration.list';
import useCookie from 'react-use-cookie';
import { Onboarding } from '@gitroom/frontend/components/onboarding/onboarding';
import { ChannelsAfterPayment } from '@gitroom/frontend/components/layout/check.payment';
import { HubspotInstalled } from '@gitroom/frontend/components/launches/hubspot.installed';
import { useModals } from '@gitroom/frontend/components/layout/new-modal';
import { Input } from '@gitroom/react/form/input';
import { Button } from '@gitroom/react/form/button';
import { FREE_PLAN_LIMITS } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/plan-limits';
import { openEarlyAccessModal } from '@gitroom/frontend/components/early-access/early-access.modal';
import { CreateGroupModal } from '@gitroom/frontend/components/launches/create.group.modal';

export const SVGLine = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="5"
      height="52"
      viewBox="0 0 5 52"
      fill="none"
      className="rtl:rotate-180"
    >
      <path
        d="M0.5 4C0.5 1.79086 2.29086 0 4.5 0V52C2.29086 52 0.5 50.2091 0.5 48V4Z"
        fill="url(#paint0_linear_1930_1119)"
      />
      <path
        d="M0.5 4C0.5 1.79086 2.29086 0 4.5 0V52C2.29086 52 0.5 50.2091 0.5 48V4Z"
        fill="url(#paint1_radial_1930_1119)"
      />
      <defs>
        <linearGradient
          id="paint0_linear_1930_1119"
          x1="-7"
          y1="-27.7727"
          x2="-2.58929"
          y2="-28.6843"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#662FDA" />
          <stop offset="1" stopColor="#5720CB" />
        </linearGradient>
        <radialGradient
          id="paint1_radial_1930_1119"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(1.19333 7.45342) rotate(21.2064) scale(16.1503 188.627)"
        >
          <stop stopColor="#8C66FF" />
          <stop offset="1" stopColor="#8C66FF" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
};
interface MenuComponentInterface {
  refreshChannel: (
    integration: Integration & {
      identifier: string;
    }
  ) => () => void;
  collapsed: boolean;
  continueIntegration: (integration: Integration) => () => void;
  totalNonDisabledChannels: number;
  mutate: (shouldReload?: boolean) => void;
  update: (shouldReload: boolean) => void;
}
export const OpenClose: FC<{
  isOpen: boolean;
}> = (props) => {
  const { isOpen } = props;
  return (
    <svg
      width="11"
      height="6"
      viewBox="0 0 22 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={clsx(
        'rotate-180 transition-all',
        isOpen ? 'rotate-180' : 'rotate-90'
      )}
    >
      <path
        d="M21.9245 11.3823C21.8489 11.5651 21.7207 11.7213 21.5563 11.8312C21.3919 11.9411 21.1986 11.9998 21.0008 11.9998H1.00079C0.802892 12 0.609399 11.9414 0.444805 11.8315C0.280212 11.7217 0.151917 11.5654 0.076165 11.3826C0.000412494 11.1998 -0.0193921 10.9986 0.0192583 10.8045C0.0579087 10.6104 0.153276 10.4322 0.293288 10.2923L10.2933 0.29231C10.3862 0.199333 10.4964 0.125575 10.6178 0.0752506C10.7392 0.0249263 10.8694 -0.000976562 11.0008 -0.000976562C11.1322 -0.000976562 11.2623 0.0249263 11.3837 0.0752506C11.5051 0.125575 11.6154 0.199333 11.7083 0.29231L21.7083 10.2923C21.8481 10.4322 21.9433 10.6105 21.9818 10.8045C22.0202 10.9985 22.0003 11.1996 21.9245 11.3823Z"
        fill="currentColor"
      />
    </svg>
  );
};
const EditGroupNameModal: FC<{
  name: string;
  id: string;
  close: () => void;
  resolve: (value: string) => void;
}> = (props) => {
  const t = useT();
  const { close, name, id, resolve } = props;
  const fetch = useFetch();
  const toaster = useToaster();
  const [groupName, setGroupName] = useState<string>(name);
  const save = useCallback(async () => {
    const response = await fetch(`/integrations/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: groupName }),
    });
    if (!response.ok) {
      const { message } = await response.json().catch(() => ({} as any));
      toaster.show(
        (Array.isArray(message) ? message[0] : message) ||
          t('could_not_save_group', 'Could not save the group.'),
        'warning'
      );
      return;
    }
    resolve(groupName);
    close();
  }, [groupName, id]);
  return (
    <div>
      <Input
        name="name"
        disableForm={true}
        label={t('group_name', 'Name')}
        value={groupName}
        onChange={(e) => setGroupName(e.target.value)}
      />
      <Button onClick={save} className="mt-[16px]">
        {t('save', 'Save')}
      </Button>
    </div>
  );
};

const EditPencil = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
    >
      <path
        d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const MenuGroupComponent: FC<
  MenuComponentInterface & {
    changeItemGroup: (id: string, group: string) => void;
    hasNamedGroups: boolean;
    group: {
      id: string;
      name: string;
      values: Array<
        Integration & {
          identifier: string;
          changeProfilePicture: boolean;
          changeNickName: boolean;
        }
      >;
    };
  }
> = (props) => {
  const {
    group,
    mutate,
    update,
    continueIntegration,
    totalNonDisabledChannels,
    refreshChannel,
    changeItemGroup,
    collapsed,
    hasNamedGroups,
  } = props;
  const t = useT();
  const modals = useModals();
  const toaster = useToaster();
  const calendar = useCalendar();
  const storageKey = (group.id || 'ungrouped') + '_isOpen';
  const [isOpen, setIsOpen] = useState(
    !!+(localStorage.getItem(storageKey) || '1')
  );
  const isFiltered = !!group.id && calendar.customer === group.id;

  const toggleGroupFilter = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (!group.id) return;
      calendar.setFilters({
        startDate: calendar.startDate,
        endDate: calendar.endDate,
        display: calendar.display as 'day' | 'week' | 'month' | 'list',
        customer: isFiltered ? null : group.id,
      });
    },
    [calendar, group.id, isFiltered]
  );

  const editGroupName = useCallback(
    async (e: any) => {
      e.stopPropagation();
      const val: string | undefined = await new Promise((resolve) => {
        modals.openModal({
          title: t('edit_group_name', 'Edit group name'),
          onClose: () => resolve(undefined),
          children: (close) => (
            <EditGroupNameModal
              name={group.name}
              id={group.id}
              close={close}
              resolve={resolve}
            />
          ),
        });
      });
      if (!val) {
        return;
      }
      await mutate();
      toaster.show(t('group_updated', 'Group Updated'), 'success');
    },
    [group.name, group.id, mutate, modals, t]
  );
  const changeOpenClose = useCallback(
    (e: any) => {
      setIsOpen(!isOpen);
      localStorage.setItem(storageKey, isOpen ? '0' : '1');
      e.stopPropagation();
    },
    [isOpen, storageKey]
  );
  const [collectedProps, drop] = useDrop(() => ({
    accept: 'menu',
    drop: (
      item: {
        id: string;
      },
      monitor
    ) => {
      changeItemGroup(item.id, group.id);
    },
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
    }),
  }));
  return (
    <div
      className="gap-[16px] flex flex-col relative"
      // @ts-ignore
      ref={drop}
    >
      {collectedProps.isOver && (
        <div className="absolute start-0 top-0 w-full h-full pointer-events-none">
          <div className="w-full h-full start-0 top-0 relative">
            <div className="bg-white/30 w-full h-full p-[8px] box-content rounded-md" />
          </div>
        </div>
      )}
      {!!group.name && (
        <div
          className="flex items-center gap-[6px] cursor-pointer group"
          onClick={changeOpenClose}
        >
          <div className="shrink-0">
            <OpenClose isOpen={isOpen} />
          </div>
          <div
            className={clsx(
              'line-clamp-1 flex-1 min-w-0 text-[13px] font-[600]',
              isFiltered && 'text-[#8C66FF]'
            )}
            {...(collapsed
              ? {
                  'data-tooltip-id': 'tooltip',
                  'data-tooltip-content': group.name,
                }
              : {})}
          >
            {group.name}
          </div>
          {!collapsed && (
            <div className="flex items-center gap-[4px] shrink-0">
              <span className="text-[11px] px-[6px] py-[1px] rounded-full bg-newTableHeader text-textItemBlur">
                {group.values.length}
              </span>
              <div
                data-tooltip-id="tooltip"
                data-tooltip-content={
                  isFiltered
                    ? t('clear_group_filter', 'Clear filter')
                    : t('filter_by_group', 'Filter calendar by this group')
                }
                className={clsx(
                  'transition-opacity p-[2px] rounded',
                  isFiltered
                    ? 'text-[#8C66FF] opacity-100'
                    : 'opacity-0 group-hover:opacity-100 text-textItemBlur hover:text-newTextColor'
                )}
                onClick={toggleGroupFilter}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M3 4H21L14 12.5V19L10 21V12.5L3 4Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div
                className="opacity-0 group-hover:opacity-100 hover:opacity-70 text-textItemBlur transition-opacity p-[2px]"
                onClick={editGroupName}
              >
                <EditPencil />
              </div>
            </div>
          )}
        </div>
      )}
      {!group.name && hasNamedGroups && (
        <div
          className="flex items-center gap-[6px] cursor-pointer group"
          onClick={changeOpenClose}
        >
          <div className="shrink-0 text-textItemBlur">
            <OpenClose isOpen={isOpen} />
          </div>
          <div
            className="line-clamp-1 flex-1 min-w-0 text-[12px] font-[500] text-textItemBlur"
            {...(collapsed
              ? {
                  'data-tooltip-id': 'tooltip',
                  'data-tooltip-content': t(
                    'ungrouped_channels',
                    'Other channels'
                  ),
                }
              : {})}
          >
            {t('ungrouped_channels', 'Other channels')}
          </div>
          {!collapsed && (
            <span className="shrink-0 text-[11px] px-[6px] py-[1px] rounded-full bg-newTableHeader text-textItemBlur">
              {group.values.length}
            </span>
          )}
        </div>
      )}
      <div
        className={clsx(
          'gap-[12px] flex flex-col relative',
          !isOpen && 'hidden'
        )}
      >
        {group.values.map((integration) => (
          <MenuComponent
            collapsed={collapsed}
            key={integration.id}
            integration={integration}
            mutate={mutate}
            continueIntegration={continueIntegration}
            update={update}
            refreshChannel={refreshChannel}
            totalNonDisabledChannels={totalNonDisabledChannels}
          />
        ))}
      </div>
    </div>
  );
};
export const MenuComponent: FC<
  MenuComponentInterface & {
    integration: Integration & {
      identifier: string;
      changeProfilePicture: boolean;
      changeNickName: boolean;
      refreshNeeded?: boolean;
    };
  }
> = (props) => {
  const {
    totalNonDisabledChannels,
    continueIntegration,
    refreshChannel,
    mutate,
    update,
    integration,
    collapsed,
  } = props;
  const user = useUser();
  const t = useT();
  const [collected, drag, dragPreview] = useDrag(() => ({
    type: 'menu',
    item: {
      id: integration.id,
    },
  }));
  return (
    <div
      // @ts-ignore
      ref={dragPreview}
      {...(integration.refreshNeeded && {
        onClick: refreshChannel(integration),
        'data-tooltip-id': 'tooltip',
        'data-tooltip-content': t(
          'channel_disconnected_click_to_reconnect',
          'Channel disconnected, click to reconnect.'
        ),
      })}
      {...(collapsed
        ? {
            'data-tooltip-id': 'tooltip',
            'data-tooltip-content': integration.name,
          }
        : {})}
      className={clsx(
        'flex gap-[12px] items-center bg-newBgColorInner hover:bg-boxHover group/profile transition-all rounded-e-[8px]',
        integration.refreshNeeded && 'cursor-pointer'
      )}
    >
      <div
        className={clsx(
          'relative gap-[6px] flex justify-center items-center',
          isBrandMark(integration.identifier)
            ? 'isolate'
            : integration.disabled && 'opacity-50'
        )}
      >
        <div className="h-full w-[4px] -ms-[12px] rounded-s-[3px] opacity-0 group-hover/profile:opacity-100 transition-opacity">
          <SVGLine />
        </div>
        {(integration.inBetweenSteps || integration.refreshNeeded) && (
          <div
            className="absolute start-0 top-0 w-[39px] h-[46px] cursor-pointer"
            onClick={
              integration.refreshNeeded
                ? undefined
                : continueIntegration(integration)
            }
          >
            <div className="bg-red-500 w-[15px] h-[15px] rounded-full -start-[7px] top-[5px] absolute z-[200] text-[10px] flex justify-center items-center">
              !
            </div>
            <div className="bg-primary/60 w-[39px] h-[46px] start-0 top-0 absolute rounded-full z-[199]" />
          </div>
        )}
        <ImageWithFallback
          fallbackSrc={'/no-picture.jpg'}
          src={integration.picture || '/no-picture.jpg'}
          className={clsx(
            'rounded-[8px] min-w-[36px] min-h-[36px]',
            isBrandMark(integration.identifier) &&
              integration.disabled &&
              'opacity-50'
          )}
          alt={integration.identifier}
          width={36}
          height={36}
        />
        {/* a brand mark stays above the reconnect overlay (z-[199]), the
            wrapper is isolated so it stays under the tooltips, and it hangs a
            little off the corner to hide less of the picture */}
        <PlatformIcon
          identifier={integration.identifier}
          size={18.41}
          inactive={integration.disabled}
          channel={
            integration.refreshNeeded || integration.inBetweenSteps
              ? undefined
              : integration.internalId
          }
          className="absolute bottom-[5px] -end-[5px]"
          iconClassName="z-10 rounded-[8px] border border-fifth"
          markClassName="z-[201] -mb-[5px] -me-[3px] transition-all bg-newBgColorInner group-hover/profile:bg-boxHover"
        />
      </div>
      <div
        // @ts-ignore
        ref={drag}
        {...(integration.disabled &&
        totalNonDisabledChannels === user?.totalChannels
          ? {
              'data-tooltip-id': 'tooltip',
              'data-tooltip-content': t(
                'channel_disabled_upgrade_plan',
                'This channel is disabled, please upgrade your plan to enable it.'
              ),
            }
          : {})}
        role="Handle"
        className={clsx(
          'group-[.sidebar]:hidden flex-1 whitespace-nowrap text-ellipsis overflow-hidden cursor-move',
          integration.disabled && 'opacity-50'
        )}
      >
        {integration.name}
      </div>
      <Menu
        canChangeProfilePicture={integration.changeProfilePicture}
        canChangeNickName={integration.changeNickName}
        refreshChannel={refreshChannel}
        mutate={mutate}
        onChange={update}
        id={integration.id}
        canEnable={
          user?.totalChannels! > totalNonDisabledChannels &&
          integration.disabled
        }
        canDisable={!integration.disabled}
      />
    </div>
  );
};
export const LaunchesComponent = () => {
  const fetch = useFetch();
  const user = useUser();
  const { billingEnabled } = useVariables();
  const router = useRouter();
  const search = useSearchParams();
  const toast = useToaster();
  const fireEvents = useFireEvents();
  const t = useT();
  const modal = useModals();
  const [reload, setReload] = useState(false);
  const [collapseMenu, setCollapseMenu] = useCookie('collapseMenu', '0');
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [channelQuery, setChannelQuery] = useState('');
  const [mode] = useCookie('mode', 'dark');
  const { isLoading, data: integrations, mutate } = useIntegrationList();

  const validIntegrations = useMemo(() => {
    return integrations?.filter(Boolean) || [];
  }, [integrations]);

  const totalNonDisabledChannels = useMemo(() => {
    return (
      validIntegrations.filter((integration: any) => !integration.disabled)
        ?.length || 0
    );
  }, [validIntegrations]);
  const changeItemGroup = useCallback(
    async (id: string, group: string) => {
      mutate(
        validIntegrations.map((integration: any) => {
          if (integration.id === id) {
            return {
              ...integration,
              customer: {
                id: group,
              },
            };
          }
          return integration;
        }),
        false
      );
      await fetch(`/integrations/${id}/group`, {
        method: 'PUT',
        body: JSON.stringify({
          group,
        }),
      });
      mutate();
    },
    [validIntegrations]
  );
  const sortedIntegrations = useMemo(() => {
    return orderBy(
      validIntegrations,
      ['type', 'disabled', 'identifier'],
      ['desc', 'asc', 'asc']
    );
  }, [validIntegrations]);
  const hasNamedGroups = useMemo(() => {
    return sortedIntegrations.some((i: any) => !!i?.customer?.name);
  }, [sortedIntegrations]);

  const menuIntegrations = useMemo(() => {
    return orderBy(
      Object.values(
        groupBy(sortedIntegrations, (o) => o?.customer?.id || '')
      ).map((p) => ({
        name: (p[0].customer?.name || '') as string,
        id: (p[0].customer?.id || '') as string,
        isEmpty: p.length === 0,
        values: orderBy(
          p,
          ['type', 'disabled', 'identifier'],
          ['desc', 'asc', 'asc']
        ),
      })),
      ['isEmpty', 'name'],
      ['desc', 'asc']
    );
  }, [sortedIntegrations]);

  const filteredMenuIntegrations = useMemo(() => {
    const q = channelQuery.trim().toLowerCase();
    if (!q) return menuIntegrations;
    return menuIntegrations
      .map((group) => {
        if (group.name.toLowerCase().includes(q)) {
          return group;
        }
        return {
          ...group,
          values: group.values.filter(
            (ch: any) =>
              ch.name?.toLowerCase().includes(q) ||
              ch.identifier?.toLowerCase().includes(q)
          ),
        };
      })
      .filter((group) => group.values.length > 0);
  }, [menuIntegrations, channelQuery]);

  const openCreateGroupModal = useCallback(() => {
    modal.openModal({
      title: t('create_group', 'Create / manage group'),
      classNames: {
        modal: 'md',
      },
      children: (close) => (
        <CreateGroupModal
          integrations={sortedIntegrations}
          close={close}
          onClose={async () => {
            await mutate();
            toast.show(t('group_updated', 'Group Updated'), 'success');
          }}
        />
      ),
    });
  }, [modal, sortedIntegrations, mutate, toast, t]);
  const update = useCallback(async (shouldReload: boolean) => {
    if (shouldReload) {
      setReload(true);
    }
    await mutate();
    if (shouldReload) {
      setReload(false);
    }
  }, []);
  const continueIntegration = useCallback(
    (integration: any) => async () => {
      router.push(
        `/launches?added=${integration.identifier}&continue=${integration.id}`
      );
    },
    []
  );
  const extensionConnect = useExtensionConnect();
  const refreshChannel = useCallback(
    (
        integration: Integration & {
          identifier: string;
          isCustomFields?: boolean;
          isChromeExtension?: boolean;
          customFields?: any[];
        }
      ) =>
      async () => {
        // Custom-fields providers (Bluesky, etc.) have no OAuth URL to redirect
        // to: reconnect by re-entering the credentials, like the menu does.
        if (integration.isCustomFields) {
          modal.openModal({
            title: t('custom_url', 'Custom URL'),
            withCloseButton: false,
            classNames: {
              modal: 'md',
            },
            children: (
              <CustomVariables
                identifier={integration.identifier}
                gotoUrl={(url: string) => router.push(url)}
                variables={integration.customFields || []}
              />
            ),
          });
          return;
        }

        if (integration.isChromeExtension) {
          await extensionConnect(integration.identifier, {
            refresh: integration.internalId,
          });
          return;
        }

        const { url } = await (
          await fetch(
            `/integrations/social/${integration.identifier}?refresh=${integration.internalId}`,
            {
              method: 'GET',
            }
          )
        ).json();
        window.location.href = url;
      },
    []
  );
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    if (search.get('msg')) {
      toast.show(search.get('msg')!, 'success');
      window?.opener?.postMessage(
        {
          msg: search.get('msg')!,
          success: false,
        },
        '*'
      );
    }
    if (search.get('added')) {
      fireEvents('channel_added');
      window?.opener?.postMessage(
        {
          msg: t('channel_added', 'Channel added'),
          success: true,
        },
        '*'
      );
    }
    if (window.opener) {
      window.close();
    }
  }, []);
  if (isLoading || reload) {
    return (
      <div className="bg-newBgColorInner p-[20px] flex flex-1 flex-col gap-[15px] transition-all items-center justify-center">
        <LoadingComponent />
      </div>
    );
  }

  // @ts-ignore
  return (
    <DNDProvider>
      <Onboarding />
      <ChannelsAfterPayment integrations={integrations} />
      <HubspotInstalled />
      <CalendarWeekProvider integrations={sortedIntegrations}>
        {channelsOpen && (
          <div
            className="hidden mobile:block fixed inset-0 bg-newBackdrop opacity-60 z-[149]"
            onClick={() => setChannelsOpen(false)}
          />
        )}
        <div
          className={clsx(
            'flex relative flex-col',
            collapseMenu === '1' && !channelsOpen
              ? 'group sidebar w-[100px]'
              : 'w-[260px]',
            channelsOpen
              ? 'mobile:fixed mobile:inset-x-0 mobile:bottom-0 mobile:z-[150] mobile:w-full mobile:max-h-[80vh] mobile:rounded-t-[16px] mobile:overflow-hidden'
              : 'mobile:hidden'
          )}
        >
          <div
            className={clsx(
              'bg-newBgColorInner p-[20px] flex flex-col gap-[15px] transition-all absolute start-0 top-0 w-full h-full mobile:static mobile:h-auto mobile:max-h-[80vh] mobile:pb-[80px] overflow-x-hidden overflow-y-auto scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor'
            )}
          >
            <div className="flex items-center gap-[6px]">
              <h2 className="group-[.sidebar]:hidden flex-1 text-[20px] font-[500]">
                {t('channels')}
              </h2>
              {sortedIntegrations.length > 0 && (
                <div
                  data-tooltip-id="tooltip"
                  data-tooltip-content={t(
                    'create_group',
                    'Create / manage group'
                  )}
                  onClick={openCreateGroupModal}
                  className="group-[.sidebar]:hidden text-btnText bg-btnSimple hover:opacity-80 rounded-[6px] w-[24px] h-[24px] flex items-center justify-center cursor-pointer select-none"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <path
                      d="M12 11V17M9 14H15M3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V9C21 7.89543 20.1046 7 19 7H13L11 5H5C3.89543 5 3 5.89543 3 7Z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
              <div
                onClick={() => setChannelsOpen(false)}
                className="hidden mobile:flex text-btnText bg-btnSimple rounded-[6px] w-[28px] h-[28px] items-center justify-center cursor-pointer select-none"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                >
                  <path
                    d="M1 1L11 11M11 1L1 11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div
                onClick={() =>
                  setCollapseMenu(collapseMenu === '1' ? '0' : '1')
                }
                className="group-[.sidebar]:rotate-[180deg] group-[.sidebar]:mx-auto mobile:hidden text-btnText bg-btnSimple rounded-[6px] w-[24px] h-[24px] flex items-center justify-center cursor-pointer select-none"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="7"
                  height="13"
                  viewBox="0 0 7 13"
                  fill="none"
                >
                  <path
                    d="M6 11.5L1 6.5L6 1.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
            <div className="flex flex-col gap-[8px] group-[.sidebar]:mx-auto group-[.sidebar]:w-[44px]">
              <AddProviderButton
                update={() => update(true)}
                currentChannelsCount={totalNonDisabledChannels}
              />
              <div className="flex gap-[8px] group-[.sidebar]:flex-col mobile:hidden">
                {sortedIntegrations?.length > 0 && <NewPost />}
                {sortedIntegrations?.length > 0 &&
                  !!user?.tier?.image_generator &&
                  (user?.tier?.image_generation_count || 0) > 0 &&
                  billingEnabled && <GeneratorComponent />}
              </div>
              {sortedIntegrations.length >= 7 &&
                (collapseMenu === '0' || channelsOpen) && (
                  <div className="relative flex items-center">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="absolute start-[10px] text-textItemBlur pointer-events-none"
                    >
                      <path
                        d="M21 21L16.65 16.65M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <input
                      type="text"
                      value={channelQuery}
                      onChange={(e) => setChannelQuery(e.target.value)}
                      placeholder={t(
                        'search_channels',
                        'Search channels or groups...'
                      )}
                      className="w-full h-[34px] ps-[30px] pe-[26px] rounded-[8px] bg-newBgColor border border-newTableBorder text-[12.5px] text-textColor placeholder:text-textItemBlur outline-none"
                    />
                    {channelQuery && (
                      <button
                        type="button"
                        onClick={() => setChannelQuery('')}
                        className="absolute end-[8px] text-textItemBlur hover:text-newTextColor text-[14px] leading-none cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                )}
            </div>
            <div className="gap-[32px] flex flex-col select-none flex-1">
              {sortedIntegrations.length === 0 &&
                (collapseMenu === '0' || channelsOpen) && (
                  <div className="flex-1 max-h-[500px] justify-center items-center flex">
                    <div className="flex flex-col gap-[12px] text-center">
                      <img
                        src={
                          mode === 'dark'
                            ? '/no-channels.svg'
                            : '/no-channels-colors.svg'
                        }
                        alt="No channels"
                        className="mx-auto min-w-[100%]"
                      />
                      <div className="font-[600] text-[20px]">
                        {t('no_channels', 'No channels yet')}
                      </div>
                      <div className="text-[14px]">
                        {t('connect_your_accounts')}
                      </div>
                    </div>
                  </div>
                )}
              {channelQuery.trim() &&
                filteredMenuIntegrations.length === 0 && (
                  <div className="text-center text-[12.5px] text-textItemBlur py-[16px]">
                    {t('no_channels_found', 'No matching channels')}
                  </div>
                )}
              {filteredMenuIntegrations.map((menu) => (
                <MenuGroupComponent
                  collapsed={collapseMenu === '1' && !channelsOpen}
                  hasNamedGroups={hasNamedGroups}
                  changeItemGroup={changeItemGroup}
                  key={menu.id || 'ungrouped'}
                  group={menu}
                  mutate={mutate}
                  continueIntegration={continueIntegration}
                  update={update}
                  refreshChannel={refreshChannel}
                  totalNonDisabledChannels={totalNonDisabledChannels}
                />
              ))}
            </div>
            <div className="mt-[5px] text-center flex flex-col gap-[8px] mobile:hidden">
              {user?.tier?.current === 'FREE' &&
                collapseMenu === '0' &&
                !channelsOpen && (
                  <div className="rounded-[12px] bg-newTableHeader border border-newBorder p-[12px] text-start flex flex-col gap-[8px]">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-textItemBlur">
                        {t('free_plan_usage_channels', 'Bağlı Kanal')}
                      </span>
                      <span className="font-[600] text-newTextColor">
                        {totalNonDisabledChannels} /{' '}
                        {user?.totalChannels || FREE_PLAN_LIMITS.maxChannels}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-textItemBlur">
                        {t('free_plan_usage_posts', 'Aylık Gönderi')}
                      </span>
                      <span className="font-[600] text-newTextColor">
                        {user?.monthlyPostsUsed ?? 0} /{' '}
                        {user?.tier?.posts_per_month ||
                          FREE_PLAN_LIMITS.maxPostsPerMonth}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openEarlyAccessModal({ trigger_source: 'pricing_page' })
                      }
                      className="w-full h-[32px] rounded-[8px] bg-[#0F3D36] hover:bg-[#134E45] border border-[#14B8A6]/40 text-[#5EEAD4] text-[11.5px] font-[700] transition-colors cursor-pointer"
                    >
                      {t(
                        'upgrade_to_pro_early_access',
                        'Pro Erken Erişim (%40 İndirim)'
                      )}
                    </button>
                  </div>
                )}
              {billingEnabled && user?.isLifetime && (
                <div>{capitalize(user?.tier?.current || '')} tier</div>
              )}
              <div>
                {process.env.NEXT_PUBLIC_VERSION
                  ? process.env.NEXT_PUBLIC_VERSION
                  : ''}
              </div>
            </div>
          </div>
        </div>
        <div
          data-tour="calendar-area"
          className="bg-newBgColorInner flex-1 min-w-0 flex-col flex p-[20px] mobile:p-[12px] gap-[12px] mobile:min-h-[600px]"
        >
          <div className="hidden mobile:flex gap-[8px]">
            <div
              onClick={() => setChannelsOpen(true)}
              className="cursor-pointer h-[44px] px-[12px] bg-btnSimple text-btnText rounded-[8px] flex items-center gap-[8px] select-none"
            >
              <div className="flex -space-x-[10px] rtl:space-x-reverse">
                {sortedIntegrations.slice(0, 3).map((integration: any) => (
                  <ImageWithFallback
                    key={integration.id}
                    fallbackSrc={`/icons/platforms/${integration.identifier}.png`}
                    src={integration.picture}
                    className="rounded-full border-2 border-btnSimple"
                    alt={integration.identifier}
                    width={24}
                    height={24}
                  />
                ))}
              </div>
              <div className="text-[14px] font-[500]">
                {sortedIntegrations.length || t('channels')}
              </div>
            </div>
            {sortedIntegrations?.length > 0 ? (
              <>
                <NewPost />
                {!!user?.tier?.image_generator &&
                  (user?.tier?.image_generation_count || 0) > 0 &&
                  billingEnabled && <GeneratorComponent />}
              </>
            ) : (
              <div className="flex-1">
                <AddProviderButton
                  update={() => update(true)}
                  currentChannelsCount={totalNonDisabledChannels}
                />
              </div>
            )}
          </div>
          <SpecialDayBanner />
          <Filters />
          <div className="flex-1 flex">
            <Calendar />
          </div>
        </div>
      </CalendarWeekProvider>
    </DNDProvider>
  );
};
