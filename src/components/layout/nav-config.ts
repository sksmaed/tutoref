import type { LucideIcon } from 'lucide-react';
import {
  Archive,
  Award,
  Bell,
  Feather,
  Folder,
  Heart,
  Home,
  Lightbulb,
  List,
  Search,
  Users,
  UploadCloud,
} from 'lucide-react';
import type { Capability } from '@/features/review-shared/types';

/**
 * 側欄導覽的唯一設定（v13 `renderSidebar()`）。
 *
 * 能不能看到某一項只看 capabilities（後端算好，前端只做 includes），
 * 這只是不畫出用不到的入口，真正的擋在後端。
 */

export interface NavContext {
  authenticated: boolean;
  capabilities: Capability[];
}

export interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** 可依身分決定連結位置。 */
  href: string | ((ctx: NavContext) => string);
  /** 判斷作用中的路徑前綴（或正規式）；預設用 href。`/` 只做完全比對。 */
  match?: (string | RegExp)[];
  visible?: (ctx: NavContext) => boolean;
}

export interface NavGroup {
  key: string;
  /** 沒有 label 的分組直接列出項目。 */
  label?: string;
  visible?: (ctx: NavContext) => boolean;
  items: NavItem[];
}

const has = (ctx: NavContext, ...caps: Capability[]) =>
  caps.some((cap) => ctx.capabilities.includes(cap));
const loggedIn = (ctx: NavContext) => ctx.authenticated;

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'main',
    items: [
      { key: 'search', label: '教案檢索', icon: Search, href: '/' },
      { key: 'resources', label: '學習資源', icon: Lightbulb, href: '/package' },
      {
        key: 'announcement',
        label: '訊息公告',
        icon: Bell,
        href: '/announcement',
        visible: loggedIn,
      },
    ],
  },
  {
    key: 'mine',
    label: '我的教案',
    items: [
      {
        key: 'plans-mine',
        label: '已歸檔教案',
        icon: Folder,
        href: '/plans/mine',
        match: ['/plans/mine', /^\/plans\/[^/]+\/edit/, '/manage', '/upload'],
        visible: loggedIn,
      },
      {
        key: 'plans-likes',
        label: '已收藏教案',
        icon: Heart,
        href: '/plans/likes',
        visible: loggedIn,
      },
    ],
  },
  {
    key: 'review',
    label: '教案驗收',
    visible: (ctx) => ctx.authenticated && has(ctx, 'review.access'),
    items: [
      {
        key: 'current-upload',
        label: '上傳本期教案',
        icon: UploadCloud,
        href: '/upload?entry=family',
        visible: (ctx) => has(ctx, 'plan.current_author'),
      },
      {
        key: 'review-family',
        label: '家內教案',
        icon: Home,
        href: '/review/family',
        visible: (ctx) => has(ctx, 'family.submit'),
      },
      {
        key: 'review-tasks',
        label: '我的驗收任務',
        icon: Feather,
        href: '/review/tasks',
        visible: (ctx) => has(ctx, 'plan.author', 'review.submit'),
      },
      {
        key: 'admin-review',
        label: '本期驗收管理',
        icon: List,
        href: '/admin/review',
        visible: (ctx) => has(ctx, 'review.manage'),
      },
    ],
  },
  {
    key: 'admin',
    label: '團本管理',
    visible: (ctx) => ctx.authenticated && has(ctx, 'organization.manage'),
    items: [
      {
        key: 'admin-members',
        label: '成員管理',
        icon: Users,
        href: '/admin/members',
        visible: (ctx) => has(ctx, 'admin.enter'),
      },
      {
        key: 'admin-plans',
        label: '教案管理',
        icon: Archive,
        href: '/admin/plans',
        visible: (ctx) => has(ctx, 'admin.enter'),
      },
      {
        key: 'admin-rubric',
        label: '驗收標準',
        icon: Award,
        href: '/admin/rubric',
        visible: (ctx) => has(ctx, 'rubric.manage'),
      },
    ],
  },
];

export const EXTERNAL_LINKS = [
  {
    key: 'manual',
    label: '使用手冊',
    href: 'https://lyrical-coaster-81e.notion.site/Tutoref-276e617dd21080c5b104f242f460a861',
  },
  {
    key: 'report',
    label: '回報錯誤',
    href: 'https://docs.google.com/forms/d/e/1FAIpQLSd-HbyD2VIXggG_6_YxHAxliwC4ZF0EtvfgZPy7WjwS-0RhLg/viewform?usp=sharing',
  },
];

export function resolveHref(item: NavItem, ctx: NavContext): string {
  return typeof item.href === 'function' ? item.href(ctx) : item.href;
}

export function isItemActive(item: NavItem, ctx: NavContext, pathname: string | null): boolean {
  if (!pathname) return false;
  const prefixes = item.match ?? [resolveHref(item, ctx)];
  return prefixes.some((prefix) => {
    if (prefix instanceof RegExp) return prefix.test(pathname);
    if (prefix === '/') return pathname === '/';
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

/** 依身分篩掉看不到的項目與空分組。 */
export function visibleGroups(ctx: NavContext): NavGroup[] {
  return NAV_GROUPS.filter((group) => !group.visible || group.visible(ctx)).map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.visible || item.visible(ctx)),
  })).filter((group) => group.items.length > 0);
}
