'use client';
import { FC, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import Link from 'next/link';

export const MenuItem: FC<{ label: string; icon: ReactNode; path: string; onClick?: () => void }> = ({
  label,
  icon,
  path,
  onClick,
}) => {
  const currentPath = usePathname();
  const isActive = currentPath.indexOf(path) === 0;

  const className = clsx(
    'group relative w-full min-w-0 h-[38px] px-[12px] gap-[11px] flex flex-row items-center justify-start rounded-[10px] text-[13.5px] transition-colors',
    isActive
      ? 'text-textItemFocused bg-boxFocused font-[600]'
      : 'text-textItemBlur font-[500] hover:text-newTextColor hover:bg-boxHover'
  );

  const inner = (
    <>
      {isActive && (
        <span
          aria-hidden="true"
          className="w-[3px] h-[18px] rounded-full bg-btnPrimary absolute start-0"
        />
      )}
      <div className="w-[20px] h-[20px] shrink-0 flex items-center justify-center [&>svg]:w-[18px] [&>svg]:h-[18px]">
        {icon}
      </div>
      <div className="flex-1 min-w-0 truncate text-start leading-tight">
        {label}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button onClick={onClick} title={label} className={className}>
        {inner}
      </button>
    );
  }

  return (
    <Link
      prefetch={true}
      href={path}
      title={label}
      {...path.indexOf('http') === 0 && { target: '_blank' }}
      className={className}
    >
      {inner}
    </Link>
  );
};
