'use client';

import { ApiError } from '@/lib/api';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import LoginSignupBoard from '@/features/auth/LoginSignupBoard';
import { setFlash } from '@/lib/flash';
import { Modal } from '@/components/ui/Modal';
import { register as apiRegister, initiateGoogleLogin } from "@/services/auth";
import { useAuth } from "@/features/auth/useAuth";


const LoginPage: React.FC = () => {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [failOpen, setFailOpen] = useState(false);
  const [failText, setFailText] = useState<string>('');

  const [signupOpen, setSignupOpen] = useState(false);
  const [signupText, setSignupText] = useState<string>('');
  const [signupConfirmText, setSignupConfirmText] = useState<'我知道了' | '前往登入'>('我知道了');
  const [signupOnConfirm, setSignupOnConfirm] = useState<(() => void) | undefined>(undefined);
  const [forceTab, setForceTab] = useState<'login' | 'signup' | undefined>(undefined);

  const { login, authenticated } = useAuth();

  useEffect(() => {
    if (!authenticated) {
      try {
        sessionStorage.removeItem('oauthPostLoginFlash');
      } catch {}
    }
  }, [authenticated]);

  const handleLogin = async (email: string, password: string, _rememberMe: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await login(email, password); // 內部會清掉舊的 term context 快取再 refresh
      setSubmitting(false);

      setFlash({
        type: 'success',
        title: '登入成功！',
        message: '可以開始檢索教案囉～',
        timeout: 5000,
      });
      const requestedNext = new URLSearchParams(window.location.search).get('next');
      router.push(requestedNext?.startsWith('/claim-invitation?token=') ? requestedNext : '/');
    } catch (e) {
      setSubmitting(false);
      setFailText(e instanceof ApiError ? e.message : '登入失敗，請稍後再試。');
      setFailOpen(true);
    }
  };


  const handleSignup = async (email: string, password: string, confirmPassword: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiRegister({ email, password1: password, password2: confirmPassword });
      setSubmitting(false);

      setSignupText('恭喜你註冊成功，現在請再次登入系統！');
      setSignupConfirmText('前往登入');
      setSignupOnConfirm(() => () => {
        setSignupOpen(false);
        setForceTab('login');
      });
      setSignupOpen(true);
    } catch (e) {
      setSubmitting(false);

      setSignupText(e instanceof ApiError ? e.message : '註冊失敗，請確認資料是否正確。');
      setSignupConfirmText('我知道了');
      setSignupOnConfirm(undefined);
      setSignupOpen(true);
    }
  };


  const handleGoogleLogin = async () => {
    try {
      const requestedNext = new URLSearchParams(window.location.search).get('next');
      if (requestedNext?.startsWith('/claim-invitation?token=')) sessionStorage.setItem('memberInvitationReturn', requestedNext);
      await initiateGoogleLogin();
    } catch (e) {
      setFailText(e instanceof ApiError ? e.message : 'Google 登入初始化失敗');
      setFailOpen(true);
    }
  };

  return (
    <div className="w-full h-full bg-black-100 flex flex-col items-center pt-8 sm:pt-[60px] px-4 sm:px-0">
      <h1 className="text-[28px] sm:text-[40px] leading-normal font-bold text-black-900 mb-6 sm:mb-10">登入註冊</h1>

      <LoginSignupBoard
        onLogin={handleLogin}
        onSignup={handleSignup}
        onGoogleLogin={handleGoogleLogin}
        forceTab={forceTab}   
      />

      <Modal
        open={failOpen}
        description={failText}
        onClose={() => setFailOpen(false)}
        confirmText="我知道了"
      />

      {/* 註冊成功/失敗 Modal */}
      <Modal
        open={signupOpen}
        description={signupText}
        onClose={() => setSignupOpen(false)}
        confirmText={signupConfirmText}
        onConfirm={signupOnConfirm}
      />
    </div>
  );
};

export default LoginPage;
