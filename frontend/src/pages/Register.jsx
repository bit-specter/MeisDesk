import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { getApiError } from '../lib/api';
import { useAuth } from '../lib/useAuth';
import { usePageTitle } from '../lib/usePageTitle';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();
  usePageTitle('Register');

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await register({ name, email, password });
      navigate('/workspace', { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle = cn(
    'w-full px-4 py-3 rounded-xl border outline-none transition-all duration-200',
    'bg-slate-50/50 border-slate-200 text-slate-800 placeholder:text-slate-400',
    'focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 hover:border-slate-300',
  );

  return (
    <div className="min-h-screen w-full flex bg-slate-50 font-sans">
      <div className="hidden lg:flex lg:w-1/2 bg-slate-900 flex-col justify-between p-12 relative overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] rounded-full bg-slate-700/20 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-slate-600/10 blur-[100px] pointer-events-none" />

        <div className="relative z-10 text-sky-300 font-bold text-2xl tracking-wide">
          MEIS Desk
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="text-4xl font-bold text-white leading-tight mb-6">
            Streamline your workflow with <span className="text-sky-300">MEIS Desk</span>
          </h1>
          <p className="text-sky-100/80 text-lg leading-relaxed">
            Sistem manajemen terintegrasi untuk mengelola project, memantau progress,
            dan menjaga hubungan baik dengan klien Anda dalam satu workspace yang efisien.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-sm text-slate-100">
          <div className="flex -space-x-2">
            <img
              src="/testimonial-avatar.jpg"
              alt="Dummy user avatar"
              className="w-8 h-8 rounded-full border-2 border-sky-800 object-cover bg-white"
            />
            <img
              src="/avatar-dummy.svg"
              alt="Dummy user avatar"
              className="w-8 h-8 rounded-full border-2 border-sky-800 object-cover bg-sky-600"
            />
            <div className="w-8 h-8 rounded-full bg-sky-500 border-2 border-sky-800 flex items-center justify-center text-xs text-white font-medium">
              +
            </div>
          </div>
          <p>Bergabung dengan developer lainnya.</p>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
        <div className="max-w-md w-full">
          <div className="flex lg:hidden items-center gap-2 text-slate-900 font-bold text-2xl tracking-wide mb-8">
            MEIS Desk
          </div>

          <div className="mb-10">
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight">
              Create an Account
            </h2>
            <p className="text-slate-500 mt-2">
              Please enter your details to create your account.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                className={inputStyle}
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">
                Email address
              </label>
              <input
                type="email"
                required
                className={inputStyle}
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                className={inputStyle}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'w-full py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all duration-200',
                'bg-sky-600 hover:bg-sky-500 active:scale-[0.98]',
                'shadow-lg shadow-sky-500/20 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none',
              )}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Creating Account
                </>
              ) : (
                <>
                  Create Account <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 text-center text-sm font-medium text-slate-600">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-sky-600 hover:text-sky-700 hover:underline transition-all"
            >
              Sign in now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
