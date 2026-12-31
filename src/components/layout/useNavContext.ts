'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { useTermContext } from '@/features/review-shared/useTermContext';
import type { NavContext } from './nav-config';

/** 側欄與頁面標題共用：登入狀態 + capabilities。 */
export function useNavContext(): NavContext & { loading: boolean } {
  // AuthProvider 可能在 Suspense 邊界完成 hydration 前已取得 session。
  // 首次 render 保持與伺服器一致，再顯示登入者的導覽。
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { loading: authLoading, authenticated } = useAuth();
  const { context, loading } = useTermContext();
  const capabilities = context?.capabilities;
  return useMemo(
    () => ({
      authenticated: mounted && authenticated,
      capabilities: mounted && authenticated ? capabilities ?? [] : [],
      loading: !mounted || authLoading || (authenticated && loading),
    }),
    [mounted, authLoading, authenticated, capabilities, loading]
  );
}
