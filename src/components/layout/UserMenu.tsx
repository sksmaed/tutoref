'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Book, Frown, LogOut, Settings } from 'lucide-react';
import { useAuth } from '@/features/auth/useAuth';
import { EXTERNAL_LINKS } from './nav-config';
import { displayName } from './user-display';

/** 側欄底部帳號；桌面向右展開，手機在帳號上方展開。 */
export default function UserMenu({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { loading, authenticated, user, logout } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname, authenticated]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onClick = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!mounted || loading) return <div className="h-12 animate-pulse rounded-lg bg-black-100" aria-label="正在載入帳號" />;

  if (!authenticated || !user) {
    return (
      <Link
        href="/login"
        onClick={onNavigate}
        className="flex min-h-11 items-center justify-center rounded-lg border border-primary-900 px-4 font-['Noto_Sans_TC'] text-[14px] text-primary-900 hover:bg-primary-100 focus-visible:outline-2 focus-visible:outline-primary-900"
      >
        登入 / 註冊
      </Link>
    );
  }

  const name = displayName(user);
  const closeMenu = () => {
    setOpen(false);
    onNavigate?.();
  };
  const handleLogout = async () => {
    setSubmitting(true);
    setError('');
    try {
      await logout();
      closeMenu();
      router.replace('/login');
    } catch {
      setError('登出失敗，請再試一次。');
    } finally {
      setSubmitting(false);
    }
  };
  const itemClass = "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-3 text-left font-['Noto_Sans_TC'] text-[15px] font-medium text-black-900 outline-none transition-colors hover:bg-black-100 focus-visible:bg-primary-100 focus-visible:text-primary-900";

  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => { setError(''); setOpen((value) => !value); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        aria-label={`${open ? '關閉' : '開啟'}使用者選單`}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-black-100 focus-visible:ring-2 focus-visible:ring-primary-900 md:py-1 ${open ? 'text-primary-900' : 'text-black-900'}`}
      >
        <span className="h-10 w-10 shrink-0 rounded-full bg-black-200 md:h-7 md:w-7" aria-hidden />
        <span className="min-w-0 font-['Noto_Sans_TC']">
          <span className="block truncate text-[14px] font-medium leading-5 md:text-[12px] md:leading-[18px]">{name}</span>
          <span className={`block truncate text-[12px] leading-5 md:text-[10px] md:leading-[15px] ${open ? 'text-primary-900' : 'text-black-500'}`} title={user.email}>
            {user.email}
          </span>
        </span>
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="帳號選單"
          // Safari/Firefox on macOS don't focus buttons/links on click, so the focused item would blur with
          // relatedTarget=null and close the menu before the click lands. Keep focus put while clicking.
          onMouseDown={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
            if (!keys.includes(event.key)) return;
            event.preventDefault();
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)'));
            const current = items.indexOf(document.activeElement as HTMLElement);
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
              (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }}
          className="absolute bottom-[calc(100%+12px)] left-0 right-0 z-50 rounded-2xl bg-white p-3 shadow-[0_4px_20px_rgba(0,0,0,0.10)] md:bottom-0 md:left-[calc(100%+28px)] md:right-auto md:w-[200px]"
        >
          {EXTERNAL_LINKS.map((link) => {
            const Icon = link.key === 'manual' ? Book : Frown;
            return (
              <a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={closeMenu} className={itemClass}>
                <Icon size={20} strokeWidth={1.8} aria-hidden />
                {link.label}
              </a>
            );
          })}
          <Link href="/account" role="menuitem" onClick={closeMenu} className={itemClass}>
            <Settings size={20} strokeWidth={1.8} aria-hidden />
            設定
          </Link>
          <div role="separator" className="mx-1 my-2 border-t border-black-100" />
          <button type="button" role="menuitem" disabled={submitting} onClick={handleLogout} className={`${itemClass} cursor-pointer disabled:cursor-wait disabled:opacity-50`}>
            <LogOut size={20} strokeWidth={1.8} aria-hidden />
            {submitting ? '登出中…' : '登出'}
          </button>
          {error && <p role="alert" className="px-3 py-2 text-[12px] text-status-alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
