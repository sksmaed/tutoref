'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { triggerHomeReset } from '@/lib/home-reset';
import { isItemActive, resolveHref, visibleGroups } from './nav-config';
import { useNavContext } from './useNavContext';
import UserMenu from './UserMenu';

interface SidebarProps {
  mobileOpen: boolean;
  onNavigate: () => void;
}

/** 桌面側欄以緊湊間距完整顯示導覽；過矮視窗仍可捲動，帳號固定在底部。 */
export default function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  const ctx = useNavContext();
  const currentUpload = pathname === '/upload' && params?.get('entry') === 'family'
    && ctx.capabilities.includes('plan.current_author');
  const groups = visibleGroups(ctx);

  return (
    <aside
      id="main-sidebar"
      className={`${mobileOpen ? 'flex' : 'hidden'} fixed bottom-3 left-3 right-3 top-16 z-[45] flex-col rounded-2xl bg-white px-4 pb-5 pt-6 shadow-[0_4px_16px_rgba(0,0,0,0.08)] md:bottom-5 md:left-5 md:right-auto md:top-5 md:z-30 md:flex md:w-[204px] md:rounded-lg md:pb-4 md:pt-3 md:shadow-[2px_2px_10px_rgba(0,0,0,0.1)]`}
      aria-label="主選單"
    >
      <Link
        href="/"
        onClick={() => {
          triggerHomeReset();
          onNavigate();
        }}
        className="mx-0 mb-5 flex shrink-0 items-center border-b border-black-100 px-2 pb-6 outline-none focus-visible:ring-2 focus-visible:ring-primary-900 md:mb-[clamp(12px,calc(6dvh-30px),20px)] md:pb-3"
      >
        <Image src="/logo.png" alt="Tutoref 教案檢索系統" width={112} height={45} className="md:h-10 md:w-auto" priority />
      </Link>

      <nav aria-label="功能導覽" className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {groups.map((group) => (
          <section key={group.key} aria-label={group.label ?? '平台功能'} className="mb-3 last:mb-0 md:mb-1">
            {group.label && (
              <h2 className="px-3 pb-3 pt-3 font-['Noto_Sans_TC'] text-[13px] font-medium text-black-500 md:mb-[clamp(0px,calc(4dvh-29px),4px)] md:px-2 md:py-[clamp(3px,calc(4.6dvh-29px),9px)] md:text-[12px] md:leading-[18px]">
                {group.label}
              </h2>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const href = resolveHref(item, ctx);
                const active = currentUpload ? item.key === 'current-upload' : isItemActive(item, ctx, pathname);
                const Icon = item.icon;
                return (
                  <li key={item.key}>
                    <Link
                      href={href}
                      onClick={() => {
                        if (href === '/') triggerHomeReset();
                        onNavigate();
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 font-['Noto_Sans_TC'] text-[15px] font-medium leading-6 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-900 md:min-h-[clamp(30px,calc(7dvh-20px),36px)] md:gap-2 md:px-2 md:py-[4px] md:text-[14px] md:leading-[21px] ${
                        active ? 'bg-primary-100 text-primary-900' : 'text-black-900 hover:bg-black-100'
                      }`}
                    >
                      <Icon size={20} strokeWidth={1.8} className="shrink-0 md:h-4 md:w-4" aria-hidden>
                        {item.key === 'announcement' && <circle cx={18} cy={4} r={2.5} stroke="none" className="hidden fill-primary-900 md:block" />}
                      </Icon>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="mt-5 shrink-0 md:mt-3">
        <UserMenu onNavigate={onNavigate} />
      </div>
    </aside>
  );
}
