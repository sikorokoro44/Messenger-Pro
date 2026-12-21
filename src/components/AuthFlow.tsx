import React, { useEffect, useState } from 'react';
import { useT } from '../i18n';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Fingerprint,
  KeyRound,
  Laptop,
  Lock,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { COUNTRY_CODES, countryFlag, validatePhoneNumber } from '../lib/phone';
import { apiFetch, setAccessToken } from '../lib/api';
import { isWebAuthnSupported, createBrowserPasskey, signBrowserPasskeyAssertion } from '../lib/webauthnClient';
import type { UserProfile, UserSettings } from '../lib/types';
import { useLanguage, setDeviceLanguage, formatTime } from '../i18n';

interface AuthFlowProps {
  onAuthenticated: (user: UserProfile, settings: UserSettings) => void;
}

type AuthStep = 'welcome' | 'register' | 'verifyOtp' | 'profileSetup' | 'enrollPasskey' | 'login' | 'recovery' | 'approval';

interface OtpChallenge {
  otpId: string;
  phoneE164: string;
  maskedPhone: string;
  expiresAt: string;
  resendAvailableAt: string;
  deliveredVia: string;
}

interface LoginMethods {
  passkey: boolean;
  deviceApproval: boolean;
}

interface ApprovalState {
  approvalId: string;
  pollToken: string;
  purpose: 'login' | 'recovery' | 'activate' | 'password_reset';
  status: string;
  expiresAt: string;
}

function deviceInfo() {
  return {
    deviceName: navigator.userAgent.includes('Mobile') ? 'Mobile Web' : 'Desktop Browser',
    deviceOs: navigator.platform || 'Web',
  };
}

export const AuthFlow: React.FC<AuthFlowProps> = ({ onAuthenticated }) => {
  const { lang, setLang, t } = useLanguage();
  const [step, setStep] = useState<AuthStep>('welcome');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Phone identity (shared by registration, sign-in and recovery).
  const [countryIso, setCountryIso] = useState('SZ');
  const activeCountry = COUNTRY_CODES.find((c) => c.iso === countryIso) ?? COUNTRY_CODES[0];
  const dialCode = activeCountry.dial;
  const [nationalNumber, setNationalNumber] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [profilePhotoFile, setProfilePhotoFile] = useState<File | null>(null);
  const [activePhoneE164, setActivePhoneE164] = useState('');

  // SMS-first registration. A passkey is enrolled after the account exists.
  const [otpChallenge, setOtpChallenge] = useState<OtpChallenge | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpPurpose, setOtpPurpose] = useState<'register' | 'signin'>('register');

  // Keep the new signup step at the top so the sticky header never covers the card.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [step, otpChallenge]);
  const [pendingAuth, setPendingAuth] = useState<{
    accessToken: string;
    user: UserProfile;
    settings: UserSettings;
  } | null>(null);

  // Existing-account sign-in.
  const [loginMethods, setLoginMethods] = useState<LoginMethods | null>(null);
  const [loginLimitation, setLoginLimitation] = useState<string | null>(null);
  const [passkeyLoginOptions, setPasskeyLoginOptions] = useState<{
    challengeToken: string;
    challenge: string;
    rpId?: string;
    allowCredentials: string[];
  } | null>(null);

  // Recovery.
  const [recoveryLimitation, setRecoveryLimitation] = useState<string | null>(null);
  const [recoveryMethods, setRecoveryMethods] = useState<{ passkey: boolean; trustedDevice: boolean } | null>(null);

  // Trusted-device approval polling.
  const [approval, setApproval] = useState<ApprovalState | null>(null);
  const [approvalConsuming, setApprovalConsuming] = useState(false);

  const passkeySupported = isWebAuthnSupported();
  const [, setCooldownTick] = useState(0);

  // Re-render the resend button when its 60-second cooldown elapses.
  useEffect(() => {
    if (step !== 'verifyOtp') return;
    const timer = setInterval(() => setCooldownTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const resetErrors = () => {
    setError(null);
    setNotice(null);
  };

  const finishAuthentication = (res: { accessToken: string; user: UserProfile; settings: UserSettings }) => {
    setAccessToken(res.accessToken);
    onAuthenticated(res.user, res.settings);
  };

  const validateIdentity = (): string | null => {
    const phoneCheck = validatePhoneNumber(dialCode, nationalNumber);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || t('Enter a valid international phone number.'));
      return null;
    }
    setActivePhoneE164(phoneCheck.e164);
    return phoneCheck.e164;
  };

  const requestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    resetErrors();
    const purpose = step === 'login' ? 'signin' : 'register';
    setOtpPurpose(purpose);
    const phoneE164 = validateIdentity();
    if (!phoneE164) return null;

    setLoading(true);
    try {
      const res = await apiFetch<{
        otpId: string;
        phoneE164: string;
        maskedPhone: string;
        expiresAt: string;
        resendAvailableAt: string;
        deliveredVia: string;
      }>('/api/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ dialCode, nationalNumber, displayName: '', purpose }),
      });
      setOtpChallenge({
        otpId: res.otpId,
        phoneE164: res.phoneE164,
        maskedPhone: res.maskedPhone,
        expiresAt: res.expiresAt,
        resendAvailableAt: res.resendAvailableAt,
        deliveredVia: res.deliveredVia,
      });
      setOtpCode('');
      setActivePhoneE164(phoneE164);
      setStep('verifyOtp');
      setNotice(t('We sent a six-digit code to {phone} via {via}. It expires in five minutes.', { phone: res.maskedPhone, via: res.deliveredVia }));
      return res;
    } catch (err) {
      setError((err as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    resetErrors();
    if (!otpChallenge) {
      setError(t('Request a new SMS code before continuing.'));
      return;
    }
    const normalizedCode = otpCode.replace(/[\s-]/g, '');
    if (!/^\d{6}$/.test(normalizedCode)) {
      setError(t('Enter the six-digit code from your SMS.'));
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        user: UserProfile;
        settings: UserSettings;
        phoneVerified?: boolean;
        passkeyEnrollmentRequired?: boolean;
      }>('/api/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ otpId: otpChallenge.otpId, phoneE164: otpChallenge.phoneE164, code: normalizedCode, purpose: otpPurpose, ...deviceInfo() }),
      });
      setOtpChallenge(null);
      setOtpCode('');
      if (otpPurpose === 'signin') {
        finishAuthentication(res);
        return;
      }
      setAccessToken(res.accessToken);
      setPendingAuth(res);
      setDisplayName(res.user.display_name || '');
      setProfilePhotoFile(null);
      setNotice(t('Phone number verified. Add your name and an optional photo to finish.'));
      setStep('profileSetup');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const enrollPasskey = async () => {
    if (!pendingAuth) {
      setError(t('Finish SMS verification before enrolling a passkey.'));
      return;
    }
    resetErrors();
    setLoading(true);
    try {
      const options = await apiFetch<{
        challenge: string;
        challengeToken: string;
        rp: { id?: string; name: string };
        rpId?: string;
        user: { id: string; name: string; displayName: string };
        excludeCredentials: string[];
      }>('/api/auth/webauthn/register-options', { method: 'POST' });

      const created = await createBrowserPasskey({
        challenge: options.challenge,
        rpName: options.rp.name,
        rpId: options.rp.id || options.rpId,
        userId: options.user.id,
        userName: options.user.name,
        displayName: options.user.displayName || pendingAuth.user.display_name,
        excludeCredentials: options.excludeCredentials,
      });

      await apiFetch('/api/auth/webauthn/register-verify', {
        method: 'POST',
        body: JSON.stringify({
          challengeToken: options.challengeToken,
          credentialId: created.credentialId,
          attestationObjectB64u: created.attestationObjectB64u,
          clientDataJsonB64u: created.clientDataJsonB64u,
          deviceLabel: `${navigator.platform || 'Device'} passkey`,
        }),
      });

      const auth = pendingAuth;
      setPendingAuth(null);
      finishAuthentication(auth);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const skipPasskeyEnrollment = () => {
    if (!pendingAuth) return;
    const auth = pendingAuth;
    setPendingAuth(null);
    finishAuthentication(auth);
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        resolve(result.includes(',') ? result.split(',')[1] : result);
      };
      reader.onerror = () => reject(reader.error || new Error(t('Could not read photo')));
      reader.readAsDataURL(file);
    });

  const saveProfileSetup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!pendingAuth) return;
    resetErrors();
    setLoading(true);
    try {
      let avatarUrl = pendingAuth.user.avatar_url;
      if (profilePhotoFile) {
        const base64Data = await fileToBase64(profilePhotoFile);
        const uploaded = await apiFetch<{ attachment: { download_url: string } }>('/api/attachments/upload', {
          method: 'POST',
          body: JSON.stringify({
            filename: profilePhotoFile.name || 'profile.jpg',
            mimeType: profilePhotoFile.type || 'image/jpeg',
            base64Data,
          }),
        });
        avatarUrl = uploaded.attachment.download_url;
      }
      const saved = await apiFetch<{ user?: UserProfile }>('/api/auth/profile', {
        method: 'POST',
        body: JSON.stringify({
          display_name: displayName.trim() || pendingAuth.user.display_name,
          avatar_url: avatarUrl ?? undefined,
        }),
      });
      const auth = pendingAuth;
      setPendingAuth(null);
      setProfilePhotoFile(null);
      finishAuthentication({ ...auth, user: saved.user ? { ...auth.user, ...saved.user } : auth.user });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const beginLogin = async (purpose: 'login' | 'recovery' = 'login') => {
    resetErrors();
    const phoneE164 = validateIdentity();
    if (!phoneE164) return null;
    setLoading(true);
    try {
      const res = await apiFetch<{
        found: boolean;
        methods: LoginMethods;
        challenge?: string;
        challengeToken?: string;
        rpId?: string;
        allowCredentials?: string[];
        limitationNotice?: string;
        error?: string;
      }>('/api/auth/login/options', {
        method: 'POST',
        body: JSON.stringify({ dialCode, nationalNumber }),
      });
      if (!res.found) {
        setLoginMethods(null);
        setPasskeyLoginOptions(null);
        setError(res.error || t('No account was found for that phone number.'));
        return null;
      }
      setLoginMethods(res.methods);
      setLoginLimitation(res.limitationNotice || null);
      const options =
        res.challenge && res.challengeToken
          ? {
              challenge: res.challenge,
              challengeToken: res.challengeToken,
              rpId: res.rpId,
              allowCredentials: res.allowCredentials || [],
            }
          : null;
      setPasskeyLoginOptions(options);
      if (purpose === 'recovery') {
        setRecoveryMethods({ passkey: res.methods.passkey, trustedDevice: res.methods.deviceApproval });
      }
      return options;
    } catch (err) {
      setError((err as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyLogin = async (
    overrideOptions?: { challenge: string; challengeToken: string; rpId?: string; allowCredentials: string[] } | null
  ) => {
    let options = overrideOptions ?? passkeyLoginOptions;
    if (!options) {
      options = await beginLogin(step === 'recovery' ? 'recovery' : 'login');
    }
    if (!options) {
      setError(t('No passkey is available for this account on this browser.'));
      return;
    }
    resetErrors();
    setLoading(true);
    try {
      const assertion = await signBrowserPasskeyAssertion({
        challenge: options.challenge,
        rpId: options.rpId,
        allowCredentials: options.allowCredentials,
      });
      const res = await apiFetch<{ accessToken: string; user: UserProfile; settings: UserSettings }>('/api/auth/login/passkey', {
        method: 'POST',
        body: JSON.stringify({
          challengeToken: options.challengeToken,
          ...assertion,
          ...deviceInfo(),
        }),
      });
      finishAuthentication(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const requestDeviceApproval = async (purpose: 'login' | 'recovery' = 'login') => {
    resetErrors();
    const phoneE164 = activePhoneE164 || validateIdentity();
    if (!phoneE164) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ approvalId: string; pollToken: string; expiresAt: string; purpose: ApprovalState['purpose'] }>(
        '/api/auth/device-approvals/request',
        {
          method: 'POST',
          body: JSON.stringify({
            identifier: phoneE164,
            purpose,
            ...deviceInfo(),
          }),
        }
      );
      setApproval({
        approvalId: res.approvalId,
        pollToken: res.pollToken,
        purpose: res.purpose,
        status: 'pending',
        expiresAt: res.expiresAt,
      });
      setApprovalConsuming(false);
      setStep('approval');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const consumeApproval = async (approvalId: string, pollToken: string) => {
    if (approvalConsuming) return;
    setApprovalConsuming(true);
    resetErrors();
    try {
      const res = await apiFetch<{ accessToken: string; user: UserProfile; settings: UserSettings }>(
        `/api/auth/device-approvals/${encodeURIComponent(approvalId)}/consume`,
        {
          method: 'POST',
          body: JSON.stringify({ pollToken, ...deviceInfo() }),
        }
      );
      finishAuthentication(res);
    } catch (err) {
      setError((err as Error).message);
      setApprovalConsuming(false);
    }
  };

  useEffect(() => {
    if (!approval || approval.status !== 'pending') return;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ status: string }>(
          `/api/auth/device-approvals/${encodeURIComponent(approval.approvalId)}/status?pollToken=${encodeURIComponent(approval.pollToken)}`
        );
        if (res.status !== 'pending') {
          setApproval((prev) => (prev ? { ...prev, status: res.status } : null));
          if (res.status === 'approved') {
            await consumeApproval(approval.approvalId, approval.pollToken);
          } else if (res.status === 'rejected') {
            setError(t('The trusted device rejected this sign-in request.'));
          } else if (res.status === 'expired') {
            setError(t('This sign-in request expired. Start again.'));
          }
        }
      } catch {
        // Transient poll failures are ignored; the next tick retries.
      }
    }, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [approval?.approvalId, approval?.pollToken, approval?.status, approvalConsuming]);

  const handleRecoveryLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    resetErrors();
    const phoneE164 = validateIdentity();
    if (!phoneE164) return;
    setLoading(true);
    try {
      const res = await apiFetch<{
        accountFound: boolean;
        methods: { passkey: boolean; trustedDevice: boolean };
        limitation: string;
      }>('/api/auth/recovery/options', {
        method: 'POST',
        body: JSON.stringify({ dialCode, nationalNumber }),
      });
      setRecoveryMethods(res.methods);
      setRecoveryLimitation(res.limitation);
      if (!res.accountFound) {
        setError(t('No account was found for that phone number.'));
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const PhoneFields = (
    <>
      <div>
        <label htmlFor="auth-country" className="field-label">
          {t('auth.country')}
        </label>
        <select
          id="auth-country"
          value={countryIso}
          onChange={(e) => setCountryIso(e.target.value)}
          className="input appearance-none"
          aria-label={t('auth.country')}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.iso} value={c.iso}>
              {countryFlag(c.iso)} {c.name} ({c.dial})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="auth-phone" className="field-label">
          {t('auth.phoneLabel')}
        </label>
        <div className="flex gap-2">
          <div className="input w-auto px-3.5 surface-2 border-transparent font-mono text-sm tabular-nums flex items-center shrink-0">
            {activeCountry.dial}
          </div>
          <input
            id="auth-phone"
            type="tel"
            autoComplete="tel-national"
            inputMode="tel"
            value={nationalNumber}
            onChange={(e) => setNationalNumber(e.target.value)}
            placeholder="78 60 1720"
            className="input flex-1 min-w-0 font-mono text-base tabular-nums"
            required
          />
        </div>
        <p className="text-[11px] text-ink-3 mt-1.5 leading-relaxed">{t('We use your number to send a one-time SMS code. It stays private.')}</p>
      </div>
    </>
  );

  const signupStepIndex = step === 'register' ? 0 : step === 'verifyOtp' ? 1 : step === 'profileSetup' ? 2 : step === 'enrollPasskey' ? 3 : -1;
  const signupSteps = [t('Phone'), t('Code'), t('Profile'), t('Passkey')];

  return (
    <div className="min-h-[100dvh] app-bg flex flex-col">
      <header className="h-16 px-4 sm:px-6 surface/80 border-b border-line flex items-center justify-between gap-3 sticky top-0 z-20">
        <button
          type="button"
          onClick={() => {
            resetErrors();
            setStep('welcome');
          }}
          className="flex items-center gap-2.5 text-left min-w-0"
          aria-label={t("Messenger Pro home")}
        >
          <div className="w-9 h-9 rounded-xl accent-bg text-white flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="w-[18px] h-[18px]" />
          </div>
          <span className="font-display text-[17px] font-bold tracking-tight truncate">{t("Messenger Pro")}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <select
            aria-label={t("Language")}
            value={lang}
            onChange={(e) => {
              const next = e.target.value as 'en' | 'ss';
              setLang(next);
              setDeviceLanguage(next);
            }}
            className="input w-auto text-xs min-h-[36px]"
          >
            <option value="en">{t("English")}</option>
            <option value="ss">{t("siSwati")}</option>
          </select>
          <button
            type="button"
            onClick={() => {
              resetErrors();
              setStep('login');
            }}
            className="btn btn-ghost min-h-[40px] px-3 text-[13px]"
          >
            {t('auth.signIn')}
          </button>
          <button
            type="button"
            onClick={() => {
              resetErrors();
              setStep('register');
            }}
            className="btn btn-primary min-h-[40px] px-4 rounded-full text-[13px] hidden sm:inline-flex"
          >
            {t('auth.register')}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row items-center justify-center px-4 py-6 sm:p-8">
        {step === 'welcome' && (
          <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-8 lg:gap-12 items-center">
            <div className="text-center lg:text-left animate-rise">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full surface border border-line accent-text text-[11px] font-semibold mb-5">
                <ShieldCheck className="w-3.5 h-3.5" />{t('Private. Simple. Yours.')}</div>
              <h1 className="font-display text-[2.1rem] sm:text-5xl font-bold tracking-tight leading-[1.08] [text-wrap:balance]">{t('Welcome to')}<span className="accent-text">{t("Messenger Pro")}</span>
              </h1>
              <p className="mt-4 text-[15px] sm:text-lg text-ink-2 leading-relaxed max-w-md mx-auto lg:mx-0">{t('Call, message and share with the people you love. Fast on slow data, and private by design.')}</p>

              {error && (
                <div role="alert" className="mt-5 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 max-w-md mx-auto lg:mx-0">
                  {error}
                </div>
              )}

              <div className="mt-7 flex flex-col sm:flex-row gap-3 max-w-md mx-auto lg:mx-0">
                <button
                  type="button"
                  onClick={() => {
                    resetErrors();
                    setStep('register');
                  }}
                  className="btn btn-primary min-h-[52px] text-[15px] flex-1 rounded-2xl"
                >
                  <UserPlus className="w-[18px] h-[18px]" />
                  <span>{t("Create your account")}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetErrors();
                    setStep('login');
                  }}
                  className="btn btn-secondary min-h-[52px] text-[15px] flex-1 rounded-2xl"
                >
                  <Lock className="w-[18px] h-[18px]" />
                  <span>{t("I already have an account")}</span>
                </button>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-2 max-w-md mx-auto lg:mx-0 text-left">
                {[
                  { icon: Phone, title: t("Phone code"), text: t("Quick SMS check") },
                  { icon: Fingerprint, title: t("Passkey"), text: t("Fast sign in") },
                  { icon: Lock, title: t("Private"), text: t("No password") },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="rounded-2xl surface border border-line p-3">
                      <Icon className="w-4 h-4 accent-text mb-1.5" />
                      <div className="text-[12px] font-semibold leading-tight">{item.title}</div>
                      <div className="text-[10px] text-ink-3 mt-0.5 leading-snug">{item.text}</div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-5 text-[11px] text-ink-3 leading-relaxed max-w-md mx-auto lg:mx-0 flex items-start gap-2 text-left">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{t('New accounts are verified by SMS. Sign in needs a passkey or a trusted device you already use. There is no password.')}</span>
              </p>
            </div>

            <div className="hidden lg:block relative rounded-[2rem] overflow-hidden border border-line min-h-[440px] bg-slate-900 shadow-lg">
              <img
                src="/src/assets/images/community_banner_design_1795976812375.jpg"
                alt={t("Messenger Pro")}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/30 to-transparent flex flex-col justify-end p-8">
                <div className="inline-flex items-center gap-2 w-fit px-3 py-1.5 rounded-full bg-white/10 backdrop-blur text-white text-[11px] font-semibold mb-3">
                  <ShieldCheck className="w-3.5 h-3.5" />{t('Private messaging for everyone')}</div>
                <h2 className="font-display text-2xl font-bold text-white leading-tight">{t('Close to the people who matter')}</h2>
                <p className="text-sm text-ink-2 mt-1.5">{t('Chats, groups, photos and files in one calm place.')}</p>
              </div>
            </div>
          </div>
        )}

        {step !== 'welcome' && signupStepIndex >= 0 && (
          <div className="w-full max-w-md mx-auto mb-4 lg:hidden">
            <div className="flex items-center justify-between text-[11px] font-semibold text-ink-3 mb-2 px-1">
              <span>{t('Step {n} of {total}', { n: signupStepIndex + 1, total: signupSteps.length })}</span>
              <span>{signupSteps[signupStepIndex]}</span>
            </div>
            <div className="h-1.5 rounded-full surface-2 overflow-hidden">
              <div className="h-full rounded-full accent-bg transition-all duration-300" style={{ width: `${((signupStepIndex + 1) / signupSteps.length) * 100}%` }} />
            </div>
          </div>
        )}

        {step === 'register' && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setStep('welcome');
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink mb-5 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />{t('Back')}</button>
            <div className="flex items-center gap-3 mb-2">
              <Phone className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Create with SMS Code")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Confirm your international number with a real six-digit SMS code. Then enroll a passkey for fast, phishing-resistant sign-in.')}</p>

            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <form onSubmit={requestOtp} className="space-y-4">
              {PhoneFields}

              <div className="p-3 rounded-xl surface-2 border border-line text-[11px] text-ink-2 flex gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 accent-text mt-0.5" />
                <span>
                  {t('The code is generated and hashed server-side and expires in five minutes. No code is shown in the browser or API response. App Lock (PIN or pattern) is optional and off by default.')}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full min-h-[50px] text-[15px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Phone className="w-4 h-4" />}
                <span>{loading ? t('Sending code…') : t('Send SMS Code')}</span>
              </button>
            </form>
          </div>
        )}

        {step === 'verifyOtp' && otpChallenge && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setOtpChallenge(null);
                setOtpCode('');
                setStep(otpPurpose === 'signin' ? 'login' : 'register');
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink mb-5 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />{t('Back')}</button>
            <div className="flex items-center gap-3 mb-2">
              <ShieldCheck className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Verify SMS Code")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Enter the six-digit code sent to')}<span className="font-mono font-semibold">{otpChallenge.maskedPhone}</span>. {t('It expires at')}{' '}
              {formatTime(new Date(otpChallenge.expiresAt))}.
            </p>

            {notice && (
              <div className="mb-4 p-3.5 rounded-2xl bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] border border-[color-mix(in_srgb,var(--accent-color)_22%,transparent)] text-[13px] accent-text">
                {notice}
              </div>
            )}
            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={verifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp-code" className="field-label">{t('Six-digit code')}</label>
                <input
                  id="otp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="input min-h-[58px] px-3 text-center text-2xl font-mono tracking-[0.4em] tabular-nums"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full min-h-[50px] text-[15px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{loading ? t("Verifying\u2026") : (otpPurpose === 'signin' ? t('Verify & Sign In') : t('Verify & Create Account'))}</span>
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-line text-center space-y-2">
              <button
                type="button"
                onClick={() => void requestOtp()}
                disabled={loading || Date.parse(otpChallenge.resendAvailableAt) > Date.now()}
                className="text-xs accent-text hover:underline font-medium disabled:opacity-50 disabled:no-underline"
              >
                {(() => {
                  const waitMs = Date.parse(otpChallenge.resendAvailableAt) - Date.now();
                  return waitMs > 0 ? t('auth.resendIn', { seconds: Math.ceil(waitMs / 1000) }) : t('auth.resend');
                })()}
              </button>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    resetErrors();
                    setOtpChallenge(null);
                    setOtpCode('');
                    setStep(otpPurpose === 'signin' ? 'login' : 'register');
                  }}
                  className="text-xs text-ink-3 hover:text-ink hover:underline font-medium"
                >{t('Use a different number')}</button>
              </div>
              {!passkeySupported && (
                <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                  {t('Passkeys are unavailable here; you can still create the account and enroll a passkey later from a supported browser.')}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 'profileSetup' && pendingAuth && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <div className="flex items-center gap-3 mb-2">
              <UserPlus className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Profile Setup")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Add your name and an optional profile photo. You can change these later in Settings.')}</p>

            {notice && (
              <div className="mb-4 p-3.5 rounded-2xl bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] border border-[color-mix(in_srgb,var(--accent-color)_22%,transparent)] text-[13px] accent-text">
                {notice}
              </div>
            )}
            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={saveProfileSetup} className="space-y-4">
              <div>
                <label htmlFor="profile-name" className="field-label">{t('Name')}</label>
                <input
                  id="profile-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={64}
                  placeholder={t("Your name")}
                  className="input"
                  required
                />
              </div>
              <div>
                <label htmlFor="profile-photo" className="field-label">
                  {t('Profile Photo (optional)')}
                </label>
                <input
                  id="profile-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setProfilePhotoFile(e.target.files?.[0] ?? null)}
                  className="input"
                />
                {profilePhotoFile && (
                  <p className="text-[11px] text-ink-3 mt-1">{profilePhotoFile.name}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full min-h-[50px] text-[15px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{loading ? t("Saving\u2026") : t('Save & Continue')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const auth = pendingAuth;
                  setPendingAuth(null);
                  setProfilePhotoFile(null);
                  if (auth) finishAuthentication(auth);
                }}
                disabled={loading}
                className="btn btn-secondary w-full min-h-[44px] text-[13px]"
              >{t('Skip for now')}</button>
            </form>
          </div>
        )}

        {step === 'enrollPasskey' && pendingAuth && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <div className="flex items-center gap-3 mb-2">
              <Fingerprint className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Add a Passkey")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Your phone number is verified. Add a device passkey now so you can sign in with Touch ID, Windows Hello, Android fingerprint/PIN, or a security key. You can enroll more passkeys later in Settings → Security.')}</p>

            {notice && (
              <div className="mb-4 p-3.5 rounded-2xl bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] border border-[color-mix(in_srgb,var(--accent-color)_22%,transparent)] text-[13px] accent-text">
                {notice}
              </div>
            )}
            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => void enrollPasskey()}
                disabled={loading}
                className="btn btn-primary w-full min-h-[50px] text-[15px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4" />}
                <span>{loading ? t('Creating passkey…') : t('Enroll Passkey on This Device')}</span>
              </button>
              <button
                type="button"
                onClick={skipPasskeyEnrollment}
                disabled={loading}
                className="btn btn-secondary w-full min-h-[46px] text-[13px]"
              >{t('Skip for now — enroll later in Settings → Security')}</button>
            </div>

            <p className="mt-4 text-[11px] text-amber-700 dark:text-amber-300">{t("Without a passkey, future sign-in depends on this device's active session or approval from an already trusted device.")}</p>
          </div>
        )}

        {step === 'login' && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setStep('welcome');
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink mb-5 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />{t('Back')}</button>
            <div className="flex items-center gap-3 mb-2">
              <Phone className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Sign In")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Enter your phone number, then use your passkey or approve on an already trusted device.')}</p>

            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="space-y-4">
              {PhoneFields}
              <button
                type="button"
                onClick={() => beginLogin('login')}
                disabled={loading}
                className="btn btn-primary w-full min-h-[48px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                <span>{loading ? t('Checking account…') : t('auth.continue')}</span>
              </button>
            </div>

            {loginMethods && (
              <div className="mt-5 space-y-3">
                <div className="text-xs font-semibold text-ink-3 uppercase tracking-wide">{t("Available methods")}</div>
                {loginMethods.passkey && (
                  <button
                    type="button"
                    onClick={() => handlePasskeyLogin()}
                    disabled={loading}
                    className="btn btn-soft w-full min-h-[48px]"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>{t("Use device passkey")}</span>
                  </button>
                )}
                {loginMethods.deviceApproval && (
                  <button
                    type="button"
                    onClick={() => requestDeviceApproval('login')}
                    disabled={loading}
                    className="btn btn-secondary w-full min-h-[48px]"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>{t("Approve on a trusted device")}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void requestOtp()}
                  disabled={loading}
                  className="btn btn-soft w-full min-h-[48px]"
                >
                  <Phone className="w-4 h-4" />
                  <span>{t('Send SMS code')}</span>
                </button>
                {!loginMethods.passkey && !loginMethods.deviceApproval && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-800 dark:text-amber-200 flex gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {t('This account has no registered passkey and no trusted device is signed in. You can still sign in with an SMS code sent to this number.')}
                    </span>
                  </div>
                )}
                {loginLimitation && <p className="text-[11px] text-ink-3">{loginLimitation}</p>}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-line space-y-2 text-center">
              <button
                type="button"
                onClick={() => {
                  resetErrors();
                  setRecoveryMethods(null);
                  setRecoveryLimitation(null);
                  setStep('recovery');
                }}
                className="text-xs accent-text hover:underline font-medium"
              >{t('Recover access with a passkey or trusted device')}</button>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    resetErrors();
                    setStep('register');
                  }}
                  className="text-xs text-ink-3 hover:text-ink"
                >{t('New here? Create an account with an SMS code')}</button>
              </div>
            </div>
          </div>
        )}

        {step === 'recovery' && (
          <div className="w-full max-w-md card p-6 sm:p-8 animate-rise">
            <button
              type="button"
              onClick={() => {
                resetErrors();
                setStep('login');
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-2 hover:text-ink mb-5 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />{t('Back to sign in')}</button>
            <div className="flex items-center gap-3 mb-2">
              <KeyRound className="w-5 h-5 accent-text" />
              <h1 className="font-display text-2xl font-bold">{t("Recover Access")}</h1>
            </div>
            <p className="text-xs text-ink-3 mb-5">{t('Recovery uses only a previously registered passkey or an already signed-in trusted device. SMS is used to create new accounts, not to bypass sign-in controls.')}</p>

            {error && (
              <div role="alert" className="mb-4 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[13px] text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleRecoveryLookup} className="space-y-4">
              {PhoneFields}
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary w-full min-h-[48px]"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{loading ? t('Checking recovery options…') : t('Check recovery options')}</span>
              </button>
            </form>

            {recoveryLimitation && (
              <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-[11px] text-amber-800 dark:text-amber-200 flex gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{recoveryLimitation}</span>
              </div>
            )}

            {recoveryMethods && (
              <div className="mt-4 space-y-2">
                {recoveryMethods.passkey && (
                  <button
                    type="button"
                    onClick={async () => {
                      const options = await beginLogin('recovery');
                      if (options) await handlePasskeyLogin(options);
                    }}
                    disabled={loading}
                    className="btn btn-soft w-full min-h-[46px]"
                  >
                    <Fingerprint className="w-4 h-4" />{t('Use registered passkey')}</button>
                )}
                {recoveryMethods.trustedDevice && (
                  <button
                    type="button"
                    onClick={() => requestDeviceApproval('recovery')}
                    disabled={loading}
                    className="btn btn-secondary w-full min-h-[46px]"
                  >
                    <Laptop className="w-4 h-4" />{t('Approve on signed-in device')}</button>
                )}
                {!recoveryMethods.passkey && !recoveryMethods.trustedDevice && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 text-center">{t('No passkey or trusted device is available for this account. SMS registration does not replace those sign-in controls, so access cannot be recovered without one.')}</p>
                )}
              </div>
            )}
          </div>
        )}

        {step === 'approval' && approval && (
          <div className="w-full max-w-md card p-6 sm:p-8 text-center animate-rise">
            <div className="w-14 h-14 rounded-2xl bg-[color-mix(in_srgb,var(--accent-color)_8%,transparent)] accent-text flex items-center justify-center mx-auto mb-4">
              {approval.status === 'approved' ? <CheckCircle2 className="w-7 h-7" /> : <Clock className="w-7 h-7" />}
            </div>
            <h1 className="font-display text-2xl font-bold">
              {approval.status === 'approved' ? t("Approved") : t('Waiting for a trusted device')}
            </h1>
            <p className="text-xs text-ink-3 mt-2 leading-relaxed">{t('Open Messenger Pro on an already signed-in trusted device. Review the request under Settings → Devices and approve or reject it. This request is single-use and expires after five minutes.')}</p>

            {error && (
              <div role="alert" className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="mt-4 p-3.5 rounded-2xl surface-2 text-left text-xs text-ink-2 space-y-1">
              <div>
                <span className="font-semibold">{t("Request:")}</span> <span className="font-mono">{approval.approvalId}</span>
              </div>
              <div>
                <span className="font-semibold">{t("Expires:")}</span> {formatTime(new Date(approval.expiresAt))}
              </div>
              <div>
                <span className="font-semibold">{t("Status:")}</span> {approval.status}
              </div>
            </div>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => consumeApproval(approval.approvalId, approval.pollToken)}
                disabled={approvalConsuming || approval.status !== 'approved'}
                className="btn btn-primary w-full min-h-[48px]"
              >
                {approvalConsuming ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{approvalConsuming ? t('Completing sign-in…') : approval.status === 'approved' ? t('Finish sign-in') : t('Waiting for approval…')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setApproval(null);
                  setStep('login');
                }}
                className="btn btn-secondary w-full min-h-[44px] text-[13px]"
              >{t('Cancel request')}</button>
            </div>
          </div>
        )}
      </main>

      <footer className="px-5 py-5 text-center text-[11px] text-ink-3 leading-relaxed max-w-md mx-auto">
        {t('Optional App Lock is off by default. New accounts are verified by SMS; sign-in still requires a passkey or an approved trusted device, never a password, carrier lookup, or SMS fallback.')}
      </footer>
    </div>
  );
};
