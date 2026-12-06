'use client';

import { FC, useMemo, useRef, useState } from 'react';
import { Select } from '@gitroom/react/form/select';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useClickOutside } from '@mantine/hooks';
import { isUSCitizen } from '@gitroom/frontend/components/launches/helpers/isuscitizen.utils';
import clsx from 'clsx';
import { RepeatIcon, DropdownArrowIcon } from '@gitroom/frontend/components/ui/icons';

const CUSTOM_REPEAT_VALUE = -1;

const UNIT_OPTIONS = [
  { value: 1, key: 'days_unit', fallback: 'Day(s)' },
  { value: 7, key: 'weeks_unit', fallback: 'Week(s)' },
  { value: 30, key: 'months_unit', fallback: 'Month(s)' },
];

const getList = (t: (key: string, fallback: string) => string) => [
  {
    value: 1,
    label: t('day', 'Day'),
  },
  {
    value: 2,
    label: t('two_days', 'Two Days'),
  },
  {
    value: 3,
    label: t('three_days', 'Three Days'),
  },
  {
    value: 4,
    label: t('four_days', 'Four Days'),
  },
  {
    value: 5,
    label: t('five_days', 'Five Days'),
  },
  {
    value: 6,
    label: t('six_days', 'Six Days'),
  },
  {
    value: 7,
    label: t('week', 'Week'),
  },
  {
    value: 14,
    label: t('two_weeks', 'Two Weeks'),
  },
  {
    value: 30,
    label: t('month', 'Month'),
  },
  {
    value: CUSTOM_REPEAT_VALUE,
    label: t('custom', 'Custom...'),
  },
  {
    value: null,
    label: t('cancel', 'Cancel'),
  },
];
export const RepeatComponent: FC<{
  repeat: number | null;
  onChange: (newVal: number) => void;
  list?: boolean;
}> = (props) => {
  const { repeat } = props;
  const t = useT();
  const list = getList(t);
  const [isOpen, setIsOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [customAmount, setCustomAmount] = useState(1);
  const [customUnit, setCustomUnit] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const ref = useClickOutside(() => {
    if (!isOpen) {
      return;
    }
    setIsOpen(false);
    setShowCustom(false);
  });

  const everyLabel = useMemo(() => {
    if (!repeat) {
      return '';
    }
    const preset = list.find((p) => p.value === repeat)?.label;
    if (preset) {
      return preset;
    }
    if (repeat % 30 === 0) {
      return `${repeat / 30} ${t('months_unit', 'Month(s)')}`;
    }
    if (repeat % 7 === 0) {
      return `${repeat / 7} ${t('weeks_unit', 'Week(s)')}`;
    }
    return `${repeat} ${t('days_unit', 'Day(s)')}`;
  }, [repeat, list, t]);

  const handleItemClick = (value: number | null) => {
    if (value === CUSTOM_REPEAT_VALUE) {
      setShowCustom(true);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return;
    }
    props.onChange(Number(value));
    setIsOpen(false);
    setShowCustom(false);
  };

  const handleCustomApply = () => {
    const clamped = Math.max(1, Math.min(999, Math.floor(customAmount || 0)));
    if (!clamped || clamped < 1) {
      return;
    }
    props.onChange(Number(clamped * customUnit));
    setIsOpen(false);
    setShowCustom(false);
  };

  if (props.list) {
    // the radio list starts with "do not repeat", the dropdown ends with cancel
    const presetList = list.filter((p) => p.value !== CUSTOM_REPEAT_VALUE);
    const options = [
      ...presetList.filter((p) => !p.value),
      ...presetList.filter((p) => p.value),
    ];
    return (
      <div className="flex flex-col gap-[8px]">
        {options.map((p) => {
          const selected = p.value ? repeat === p.value : !repeat;
          return (
            <div
              onClick={() => props.onChange(Number(p.value))}
              key={p.label}
              className="min-h-[48px] px-[12px] flex items-center justify-between gap-[12px] cursor-pointer select-none"
            >
              <div className="text-[14px] font-[400]">
                {p.value ? p.label : t('do_not_repeat', 'Do Not Repeat')}
              </div>
              <div
                className={clsx(
                  'w-[24px] h-[24px] rounded-full border-[1.5px] flex justify-center items-center',
                  selected ? 'border-[#FC69FF]' : 'border-newTextColor/20'
                )}
              >
                {selected && (
                  <div className="w-[12px] h-[12px] rounded-full bg-[#FC69FF]" />
                )}
              </div>
            </div>
          );
        })}
        {!!repeat && !presetList.some((p) => p.value === repeat) && (
          <div className="min-h-[48px] px-[12px] flex items-center justify-between gap-[12px] select-none">
            <div className="text-[14px] font-[400]">{everyLabel}</div>
            <div className="w-[24px] h-[24px] rounded-full border-[1.5px] border-[#FC69FF] flex justify-center items-center">
              <div className="w-[12px] h-[12px] rounded-full bg-[#FC69FF]" />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={clsx(
        'border rounded-[8px] justify-center flex items-center relative h-[44px] text-[15px] font-[600] select-none',
        isOpen ? 'border-btnPrimary' : 'border-newTextColor/10',
      )}
    >
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="px-[16px] justify-center flex gap-[8px] items-center h-full select-none flex-1"
      >
        <div className="cursor-pointer">
          <RepeatIcon />
        </div>
        <div className="cursor-pointer">
          {repeat
            ? `${t('repeat_post_every_label', 'Repeat Post Every')} ${everyLabel}`
            : t('repeat_post_every', 'Repeat Post Every...')}
        </div>
        <div className="cursor-pointer">
          <DropdownArrowIcon rotated={isOpen} />
        </div>
      </div>
      {isOpen && (
        <div className="z-[300] absolute start-0 bottom-[100%] w-[320px] bg-newBgColorInner p-[12px] menu-shadow -translate-y-[10px] flex flex-col">
          {!showCustom &&
            list.map((p) => (
              <div
                onClick={() => handleItemClick(p.value)}
                key={p.label}
                className={clsx(
                  'h-[40px] py-[8px] px-[20px] -mx-[12px] hover:bg-newBgColor cursor-pointer',
                  p.value === CUSTOM_REPEAT_VALUE && 'text-btnPrimary font-[700]'
                )}
              >
                {p.label}
              </div>
            ))}

          {showCustom && (
            <div className="flex flex-col gap-[10px]">
              <div className="text-[14px] font-[600] mb-[2px]">
                {t('custom_repeat', 'Custom Repeat Interval')}
              </div>

              <div className="flex gap-[8px] items-center">
                <input
                  ref={inputRef}
                  type="number"
                  min={1}
                  max={999}
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(Number(e.target.value));
                  }}
                  className="w-[70px] h-[36px] rounded-[6px] border border-tableBorder bg-newBgColor text-center text-[15px] font-[600] focus:outline-none focus:border-btnPrimary"
                />
                <div className="flex gap-[4px]">
                  {UNIT_OPTIONS.map((u) => (
                    <button
                      key={u.value}
                      type="button"
                      onClick={() => setCustomUnit(u.value)}
                      className={clsx(
                        'h-[36px] px-[10px] rounded-[6px] text-[12px] font-[600] border transition-colors cursor-pointer',
                        customUnit === u.value
                          ? 'bg-btnPrimary border-btnPrimary text-white'
                          : 'border-newTextColor/20 hover:border-btnPrimary hover:text-btnPrimary'
                      )}
                    >
                      {t(u.key, u.fallback)}
                    </button>
                  ))}
                </div>
              </div>

              {customAmount > 0 && (
                <div className="text-[12px] text-newTextColor/60">
                  {customAmount} {t(UNIT_OPTIONS.find((u) => u.value === customUnit)?.key || 'days_unit', UNIT_OPTIONS.find((u) => u.value === customUnit)?.fallback || 'Day(s)')} = {Math.max(1, Math.min(999, Math.floor(customAmount))) * customUnit} {t('days_unit', 'Day(s)')}
                </div>
              )}

              <div className="flex gap-[8px] mt-[4px]">
                <button
                  type="button"
                  onClick={() => setShowCustom(false)}
                  className="flex-1 h-[34px] rounded-[6px] border border-newTextColor/20 text-[13px] font-[600] hover:bg-newBgColor cursor-pointer"
                >
                  {t('back', 'Back')}
                </button>
                <button
                  type="button"
                  onClick={handleCustomApply}
                  disabled={!customAmount || customAmount < 1}
                  className="flex-1 h-[34px] rounded-[6px] bg-btnPrimary text-white text-[13px] font-[600] disabled:opacity-40 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  {t('apply', 'Apply')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
