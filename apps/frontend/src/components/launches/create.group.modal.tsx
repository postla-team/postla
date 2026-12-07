'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { Button } from '@gitroom/react/form/button';
import { Checkbox } from '@gitroom/react/form/checkbox';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useToaster } from '@gitroom/react/toaster/toaster';
import ImageWithFallback from '@gitroom/react/helpers/image.with.fallback';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';

export interface GroupModalIntegration {
  id: string;
  name: string;
  picture?: string | null;
  identifier: string;
  customer?: {
    id?: string;
    name?: string;
  } | null;
}

export const CreateGroupModal: FC<{
  integrations: GroupModalIntegration[];
  onClose: () => void | Promise<void>;
  close: () => void;
}> = ({ integrations, onClose, close }) => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();

  const [groupName, setGroupName] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    return (await fetch('/integrations/customers')).json();
  }, [fetch]);

  const { data: fetchedCustomers } = useSWR('/customers', loadCustomers);

  const existingGroups = useMemo(() => {
    const names = new Set<string>();
    if (Array.isArray(fetchedCustomers)) {
      for (const c of fetchedCustomers) {
        if (c?.name?.trim()) {
          names.add(c.name.trim());
        }
      }
    }
    for (const integration of integrations) {
      const name = integration?.customer?.name?.trim();
      if (name) {
        names.add(name);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [fetchedCustomers, integrations]);

  const matchedExistingGroup = useMemo(() => {
    const normalized = groupName.trim().toLowerCase();
    if (!normalized) return undefined;
    return existingGroups.find((g) => g.toLowerCase() === normalized);
  }, [existingGroups, groupName]);

  const selectExistingGroup = useCallback(
    (name: string) => {
      setGroupName(name);
      const normalized = name.trim().toLowerCase();
      const memberIds = integrations
        .filter((ch) => ch.customer?.name?.trim().toLowerCase() === normalized)
        .map((ch) => ch.id);
      setSelectedIds(new Set(memberIds));
    },
    [integrations]
  );

  const toggleChannel = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const canSave =
    !saving &&
    !!groupName.trim() &&
    (!!matchedExistingGroup || selectedIds.size > 0);

  const saveGroup = useCallback(async () => {
    const trimmed = groupName.trim();
    if (!trimmed) return;
    if (!matchedExistingGroup && selectedIds.size === 0) return;

    const normalized = trimmed.toLowerCase();
    const toAssign = integrations
      .filter(
        (ch) =>
          selectedIds.has(ch.id) &&
          (ch.customer?.name?.trim() || '') !== trimmed
      )
      .map((ch) => ch.id);

    const toRemove = matchedExistingGroup
      ? integrations
          .filter(
            (ch) =>
              ch.customer?.name?.trim().toLowerCase() === normalized &&
              !selectedIds.has(ch.id)
          )
          .map((ch) => ch.id)
      : [];

    setSaving(true);
    try {
      // Sequential requests prevent racing findFirst/create on a new Customer row.
      for (const id of toAssign) {
        const res = await fetch(`/integrations/${id}/customer-name`, {
          method: 'PUT',
          body: JSON.stringify({ name: trimmed }),
        });
        if (!res.ok) {
          toaster.show(
            t('could_not_save_group', 'Could not save the group.'),
            'warning'
          );
          return;
        }
      }

      for (const id of toRemove) {
        const res = await fetch(`/integrations/${id}/customer-name`, {
          method: 'PUT',
          body: JSON.stringify({ name: '' }),
        });
        if (!res.ok) {
          toaster.show(
            t('could_not_save_group', 'Could not save the group.'),
            'warning'
          );
          return;
        }
      }

      await onClose();
      close();
    } finally {
      setSaving(false);
    }
  }, [
    groupName,
    matchedExistingGroup,
    selectedIds,
    integrations,
    fetch,
    toaster,
    t,
    onClose,
    close,
  ]);

  return (
    <div className="relative w-full flex flex-col gap-[16px]">
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="create-group-name" className="text-[14px] text-white">
          {t('group_name', 'Name')}
        </label>
        <input
          id="create-group-name"
          autoFocus
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder={t(
            'group_name_placeholder',
            'e.g. Client or person name...'
          )}
          autoComplete="off"
          className="bg-newBgColorInner h-[42px] border-newTableBorder border rounded-[8px] text-textColor placeholder:text-textItemBlur px-[14px] text-[14px] outline-none"
        />
      </div>

      {existingGroups.length > 0 && (
        <div className="flex flex-col gap-[6px]">
          <div className="text-[12px] text-textItemBlur">
            {t('existing_groups', 'Existing groups')}
          </div>
          <div className="flex flex-wrap gap-[6px]">
            {existingGroups.map((name) => {
              const active =
                groupName.trim().toLowerCase() === name.toLowerCase();
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => selectExistingGroup(name)}
                  className={clsx(
                    'px-[10px] py-[4px] rounded-full text-[12px] border transition-colors cursor-pointer',
                    active
                      ? 'border-[#612BD3] bg-[#612BD3]/20 text-white'
                      : 'border-newTableBorder bg-newBgColorInner text-textColor hover:bg-boxFocused'
                  )}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-[8px]">
        <div className="text-[13px] text-textItemBlur">
          {t('select_channels_for_group', 'Select channels')}
        </div>
        <div className="max-h-[260px] overflow-y-auto flex flex-col gap-[4px] pe-[4px] scrollbar scrollbar-thumb-fifth scrollbar-track-newBgColor">
          {integrations.map((ch) => {
            const isSelected = selectedIds.has(ch.id);
            const currentGroup = ch.customer?.name?.trim();
            const inOtherGroup =
              !!currentGroup &&
              currentGroup.toLowerCase() !== groupName.trim().toLowerCase();

            return (
              <div
                key={ch.id}
                onClick={() => toggleChannel(ch.id)}
                className={clsx(
                  'flex items-center gap-[10px] px-[10px] py-[8px] rounded-[8px] cursor-pointer select-none border transition-colors',
                  isSelected
                    ? 'border-[#612BD3]/60 bg-boxFocused'
                    : 'border-transparent hover:bg-boxHover'
                )}
              >
                <div className="pointer-events-none">
                  <Checkbox disableForm={true} checked={isSelected} />
                </div>
                <ImageWithFallback
                  fallbackSrc="/no-picture.jpg"
                  src={ch.picture || '/no-picture.jpg'}
                  alt={ch.name}
                  width={28}
                  height={28}
                  className="rounded-[6px] min-w-[28px] min-h-[28px] w-[28px] h-[28px] object-cover"
                />
                <PlatformIcon
                  identifier={ch.identifier}
                  size={16}
                  iconClassName="rounded-[4px]"
                  markClassName="bg-newBgColorInner"
                />
                <div className="flex-1 min-w-0 truncate text-[13.5px]">
                  {ch.name}
                </div>
                {inOtherGroup && (
                  <span className="shrink-0 text-[11px] px-[8px] py-[2px] rounded-full bg-newTableHeader text-textItemBlur max-w-[110px] truncate">
                    {currentGroup}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="pt-[4px] flex justify-end gap-[10px]">
        <Button disabled={!canSave} onClick={saveGroup}>
          {t('save', 'Save')}
        </Button>
      </div>
    </div>
  );
};
