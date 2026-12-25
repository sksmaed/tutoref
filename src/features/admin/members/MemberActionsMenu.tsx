'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail, MoreHorizontal, Pencil } from 'lucide-react';
import type { RosterMember } from '@/services/members';

interface Props {
  member: RosterMember;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: () => void;
  onResend: () => void;
}

/** Render outside the table's scroll container; keep every action inside the viewport. */
export function MemberActionsMenu({ member, open, disabled, onOpenChange, onEdit, onResend }: Props) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const initialFocus = useRef<'first' | 'last'>('first');
  const latestOpenChange = useRef(onOpenChange);
  latestOpenChange.current = onOpenChange;
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPosition(null); return; }
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const update = () => {
      const anchor = trigger.getBoundingClientRect();
      if (anchor.bottom < 0 || anchor.top > window.innerHeight) {
        latestOpenChange.current(false);
        return;
      }
      const bounds = menu.getBoundingClientRect();
      const below = window.innerHeight - anchor.bottom - 8;
      const above = anchor.top - 8;
      const top = below >= bounds.height || below >= above ? anchor.bottom + 6 : anchor.top - bounds.height - 6;
      setPosition({
        top: Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8)),
        left: Math.max(8, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 8)),
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(menu);
    observer.observe(trigger);
    const table = trigger.closest('table');
    if (table) observer.observe(table);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  const positioned = position !== null;
  useEffect(() => {
    if (!open || !positioned) return;
    const items = menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)');
    if (items?.length) (initialFocus.current === 'last' ? items[items.length - 1] : items[0]).focus({ preventScroll: true });
  }, [open, positioned]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) latestOpenChange.current(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function closeAndRestoreFocus() {
    onOpenChange(false);
    triggerRef.current?.focus();
  }
  const itemClass = 'flex min-h-10 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[14px] font-medium text-black-900 outline-none hover:bg-primary-100 focus-visible:bg-primary-100 disabled:opacity-50';

  return <>
    <button ref={triggerRef} id={`${id}-trigger`} type="button" aria-label={`管理 ${member.name}`} aria-haspopup="menu"
      aria-expanded={open} aria-controls={open ? id : undefined} disabled={disabled}
      onClick={() => { initialFocus.current = 'first'; onOpenChange(!open); }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); initialFocus.current = event.key === 'ArrowUp' ? 'last' : 'first'; onOpenChange(true);
        } else if (event.key === 'Escape' && open) { event.preventDefault(); closeAndRestoreFocus(); }
      }}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md outline-none transition-colors hover:bg-primary-100 focus-visible:ring-2 focus-visible:ring-primary-900 disabled:opacity-50 ${open ? 'bg-primary-100 text-primary-900' : 'text-black-700'}`}>
      <MoreHorizontal size={20} aria-hidden />
    </button>
    {open && createPortal(<div ref={menuRef} id={id} role="menu" aria-label={`${member.name}的更多操作`}
      style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? 'visible' : 'hidden', maxHeight: 'calc(100dvh - 16px)' }}
      className="fixed z-[60] w-44 overflow-y-auto rounded-lg border border-black-200 bg-white p-1 font-['Noto_Sans_TC'] shadow-[0_4px_16px_rgba(0,0,0,0.12)]"
      // Safari/Firefox on macOS don't focus buttons on click, so the focused item would blur with
      // relatedTarget=null and close the menu before the click lands. Keep focus put while clicking.
      onMouseDown={(event) => event.preventDefault()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null) && event.relatedTarget !== triggerRef.current) onOpenChange(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeAndRestoreFocus(); return; }
        if (event.key === 'Tab') { closeAndRestoreFocus(); return; }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }}>
      <button type="button" role="menuitem" className={itemClass} onClick={() => { onOpenChange(false); onEdit(); }}><Pencil size={16} aria-hidden />編輯角色</button>
      {member.status === 'unclaimed' && <button type="button" role="menuitem" disabled={disabled} className={itemClass} onClick={() => { closeAndRestoreFocus(); onResend(); }}><Mail size={16} aria-hidden />重寄授權信</button>}
    </div>, document.body)}
  </>;
}
