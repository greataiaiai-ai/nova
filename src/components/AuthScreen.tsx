import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { auth } from '../lib/firebase';
import { NovaLogo } from './NovaLogo';

interface AuthScreenProps {
  unverifiedUser: User | null;
  onUserVerified: () => Promise<void>;
}

type AuthMode = 'login' | 'register' | 'reset';

function mapFirebaseAuthError(code: string): { message: string; isProviderDisabled?: boolean } {
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        isProviderDisabled: true,
        message:
          'Вход по Email и паролю ещё не включён в настройках Firebase Authentication вашего проекта. Включите провайдер «Email/Password» в Firebase Console → Authentication → Sign-in method, либо войдите через Google.',
      };
    case 'auth/email-already-in-use':
      return { message: 'Этот email уже зарегистрирован в NOVA.' };
    case 'auth/invalid-email':
      return { message: 'Некорректный формат электронной почты.' };
    case 'auth/weak-password':
      return { message: 'Пароль должен содержать не менее 6 символов.' };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'Неверный email или пароль.' };
    case 'auth/too-many-requests':
      return { message: 'Слишком много попыток. Попробуйте через пару минут.' };
    case 'auth/popup-closed-by-user':
      return { message: 'Окно авторизации Google было закрыто.' };
    default:
      return { message: 'Не удалось выполнить авторизацию. Проверьте данные и попробуйте снова.' };
  }
}

export function AuthScreen({ unverifiedUser, onUserVerified }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [providerDisabled, setProviderDisabled] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setProviderDisabled(false);
    setLoading(true);

    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        if (!cred.user.emailVerified) {
          await sendEmailVerification(cred.user);
          setInfoMsg('Мы отправили письмо для подтверждения почты. Проверьте входящие.');
        }
      } else if (mode === 'register') {
        const trimmedName = username.trim();
        if (trimmedName.length < 2) {
          setErrorMsg('Введите имя пользователя (минимум 2 символа).');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 64) });
        await sendEmailVerification(cred.user);
        setInfoMsg('Аккаунт создан! Мы отправили письмо для подтверждения почты.');
      } else if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg('Ссылка для восстановления пароля отправлена на вашу почту.');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const mapped = mapFirebaseAuthError(code);
      setErrorMsg(mapped.message);
      setProviderDisabled(Boolean(mapped.isProviderDisabled));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setProviderDisabled(false);
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const mapped = mapFirebaseAuthError(code);
      setErrorMsg(mapped.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setLoading(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      await sendEmailVerification(unverifiedUser);
      setInfoMsg('Повторное письмо отправлено. Проверьте «Входящие» и «Спам».');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setErrorMsg(mapFirebaseAuthError(code).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!unverifiedUser) return;
    setLoading(true);
    setErrorMsg('');
    try {
      await unverifiedUser.reload();
      if (auth.currentUser?.emailVerified) {
        await auth.currentUser.getIdToken(true);
        await onUserVerified();
      } else {
        setErrorMsg('Почта пока не подтверждена. Перейдите по ссылке в письме.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (unverifiedUser) {
    return (
      <div className="min-h-screen bg-[#090711] flex items-center justify-center p-4 relative overflow-hidden">
        <div
          className="absolute -top-40 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full blur-3xl opacity-20 pointer-events-none"
          style={{ background: 'radial-gradient(circle, #9147FF 0%, #FF55C8 60%, transparent 75%)' }}
        />
        <div className="relative z-10 max-w-md w-full rounded-3xl bg-[#110E1D] border border-white/10 p-7 space-y-5 animate-nova-in">
          <div className="flex items-center gap-3.5">
            <NovaLogo size="md" />
            <div>
              <h1 className="font-display text-xl font-bold text-white">Подтверждение почты</h1>
              <p className="text-xs text-[#A69EC2]">{unverifiedUser.email}</p>
            </div>
          </div>
          <p className="text-sm text-[#CFC8E8] leading-relaxed">
            Для защиты вашего аккаунта NOVA мы отправили ссылку подтверждения на ваш email. Откройте письмо, перейдите по ссылке и нажмите кнопку ниже.
          </p>
          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-200">
              {infoMsg}
            </div>
          )}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleCheckVerified}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-[#9147FF] to-[#FF55C8] hover:opacity-95 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Я подтвердил почту
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleResendVerification}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl font-medium text-sm text-[#DCD6F7] bg-white/5 hover:bg-white/10 transition-colors"
            >
              Отправить письмо повторно
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full min-h-[40px] py-2 text-xs text-[#A69EC2] hover:text-white transition-colors"
            >
              Выйти и использовать другой аккаунт
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090711] flex items-center justify-center p-4 sm:p-8 relative overflow-hidden">
      <div
        className="absolute -top-48 -left-32 w-[540px] h-[540px] rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #9147FF 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-48 -right-32 w-[540px] h-[540px] rounded-full blur-3xl opacity-15 pointer-events-none"
        style={{ background: 'radial-gradient(circle, #FF55C8 0%, transparent 70%)' }}
      />

      <div className="relative z-10 w-full max-w-4xl grid lg:grid-cols-12 rounded-3xl overflow-hidden bg-[#100D1B] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.6)]">
        {/* Left brand showcase */}
        <div className="lg:col-span-5 p-8 flex flex-col justify-between bg-gradient-to-br from-[#19122E] via-[#120D22] to-[#0B0815] border-b lg:border-b-0 lg:border-r border-white/[0.07]">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <NovaLogo size="lg" />
              <div>
                <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                  NOVA
                </span>
                <p className="text-xs text-[#B5ACD4]">Мессенджер нового поколения</p>
              </div>
            </div>
            <h2 className="font-display text-2xl font-bold leading-snug text-white [text-wrap:balance]">
              Личные и групповые чаты, звонки и живые профили
            </h2>
            <p className="text-sm text-[#A69EC2] leading-relaxed">
              Мгновенная синхронизация сообщений, голосовые и видеозвонки WebRTC, честная система кристаллов активности и коллекция подарков.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/[0.07] space-y-2.5 text-xs text-[#A69EC2]">
            <div className="flex items-center justify-between">
              <span>Бонус при регистрации</span>
              <span className="text-[#FF55C8] font-mono-num">+5 кристаллов</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Голосовые и видеозвонки</span>
              <span className="text-[#FF55C8] font-medium">WebRTC</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Начисление кристаллов</span>
              <span className="text-[#C084FC] font-mono-num">10 / 10 часов</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Синхронизация данных</span>
              <span className="text-white/80">В реальном времени</span>
            </div>
          </div>
        </div>

        {/* Right auth form */}
        <div className="lg:col-span-7 p-6 sm:p-9 flex flex-col justify-center">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                  : 'text-[#A69EC2] hover:text-white'
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                  : 'text-[#A69EC2] hover:text-white'
              }`}
            >
              Регистрация
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setErrorMsg('');
                setInfoMsg('');
              }}
              className={`flex-1 min-h-[40px] py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                mode === 'reset'
                  ? 'bg-gradient-to-r from-[#9147FF] to-[#FF55C8] text-white'
                  : 'text-[#A69EC2] hover:text-white'
              }`}
            >
              Сброс пароля
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#BFB7DA] mb-1.5">
                  Имя пользователя
                </label>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Например, Артём Волков"
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#171326] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF] transition-colors"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#BFB7DA] mb-1.5">
                Электронная почта
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#7E749E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#171326] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF] transition-colors"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-[#BFB7DA] mb-1.5">
                  Пароль
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#7E749E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Минимум 6 символов"
                    className="w-full min-h-[44px] pl-10 pr-11 rounded-xl bg-[#171326] border border-white/10 text-sm text-white placeholder-[#6F668E] focus:outline-none focus:border-[#9147FF] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#8B81AC] hover:text-white"
                    aria-label="Показать или скрыть пароль"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200 space-y-1.5">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
                {providerDisabled && (
                  <p className="text-[11px] text-rose-300/80 pl-6">
                    Чтобы включить Email/Password: откройте Firebase Console → ваш проект → Authentication → Sign-in method → Email/Password → Включить.
                  </p>
                )}
              </div>
            )}

            {infoMsg && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-200">
                {infoMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[46px] py-2.5 px-5 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-[#9147FF] to-[#FF55C8] hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-50 shadow-[0_8px_24px_rgba(145,71,255,0.3)]"
            >
              {loading
                ? 'Выполняется...'
                : mode === 'login'
                  ? 'Войти в NOVA'
                  : mode === 'register'
                    ? 'Создать аккаунт'
                    : 'Отправить ссылку сброса'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#6F668E]">
            <div className="h-px flex-1 bg-white/[0.07]" />
            <span>или</span>
            <div className="h-px flex-1 bg-white/[0.07]" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-sm font-medium text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            Продолжить через Google
          </button>
        </div>
      </div>
    </div>
  );
}
