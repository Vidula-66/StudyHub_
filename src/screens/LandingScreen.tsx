import React, { useState } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  LineChart,
  Lock,
  Mail,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { OfflineBanner, ThemeToggleButton } from '../components/Layout';
import { SafeImage } from '../components/MediaImage';
import { Modal } from '../components/Modal';
import { DEFAULT_GROUP_COVER } from '../utils/media';

export const LandingScreen: React.FC = () => {
  const { signIn, register, switchDemoAccount, navigate } = useApp();

  const [authTab, setAuthTab] = useState<'signin' | 'register'>('signin');

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('aarav.sharma@campus.edu.in');
  const [signInPassword, setSignInPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [signInError, setSignInError] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regContext, setRegContext] = useState('');
  const [regError, setRegError] = useState('');

  // Reset Password modal
  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  // Campus Guidelines modal
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError('');
    const res = await signIn(signInEmail, signInPassword);
    if (!res.ok) {
      setSignInError(res.error || 'Unable to sign in.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    const res = await register(regName, regEmail, regPassword, regContext);
    if (!res.ok) {
      setRegError(res.error || 'Unable to create account.');
    }
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    setResetSent(true);
  };

  return (
    <div className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body min-h-screen flex flex-col">
      <OfflineBanner />

      {/* Top Navigation */}
      <header className="w-full border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90">
        <div className="max-w-7xl mx-auto px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate({ name: 'landing' })}
            className="inline-flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded-md cursor-pointer"
          >
            <span className="w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              StudyHub
            </span>
          </button>

          <div className="flex items-center gap-gutter-sm">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm">
              Campus Pilot · v1.2
            </span>
            <ThemeToggleButton />
          </div>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        {/* Left: Product Value & Academic Context */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-lg pr-0 lg:pr-gutter-xl">
          <div className="inline-flex items-center gap-gutter-sm self-start px-3 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary border border-light-outline-variant/60 dark:border-dark-outline-variant/60">
            <GraduationCap className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-md">Academic Collaboration Platform</span>
          </div>

          <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            One focused workspace for your study groups, notes, and deadlines.
          </h1>

          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            Stop hunting across chat threads and shared drives. Create invite-only study groups, organize subject
            resources, assign tasks with clear due dates, and track group progress before exams.
          </p>

          {/* Hero Collaboration Illustration */}
          <figure className="rounded-lg overflow-hidden border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low dark:bg-dark-surface-container shadow-sm">
            <SafeImage
              src="/images/hero-collaboration.jpg"
              fallbackSrc={DEFAULT_GROUP_COVER}
              alt="University students collaborating around laptops and study notebooks in a bright campus workspace"
              loading="eager"
              className="w-full aspect-[16/9] max-h-64 sm:max-h-72 object-cover block dark:brightness-95"
            />
          </figure>

          {/* Core MVP Capabilities Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-gutter-sm">
            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md flex items-start gap-gutter-md">
              <span className="w-10 h-10 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Private study groups
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Join via invite code with role-based access for owners and peers.
                </p>
              </div>
            </div>

            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md flex items-start gap-gutter-md">
              <span className="w-10 h-10 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                <FolderKanban className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Findable resources
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Keep lecture PDFs, lab sheets, and reference links tied to each subject.
                </p>
              </div>
            </div>

            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md flex items-start gap-gutter-md">
              <span className="w-10 h-10 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Clear task ownership
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Assign coursework, set due dates, and spot overdue items at a glance.
                </p>
              </div>
            </div>

            <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-md flex items-start gap-gutter-md">
              <span className="w-10 h-10 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center shrink-0">
                <LineChart className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Group progress feed
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  See recent updates and completion status across every active group.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right: Authentication Card */}
        <section className="lg:col-span-5">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/60 dark:border-dark-outline-variant/60 rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
            {/* Auth Mode Switcher */}
            <div className="flex flex-col gap-gutter-lg">
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 p-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={authTab === 'signin'}
                  onClick={() => {
                    setAuthTab('signin');
                    setRegError('');
                  }}
                  className={`py-2 rounded-full font-label text-label-lg transition-colors cursor-pointer ${
                    authTab === 'signin'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  Sign in
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={authTab === 'register'}
                  onClick={() => {
                    setAuthTab('register');
                    setSignInError('');
                  }}
                  className={`py-2 rounded-full font-label text-label-lg transition-colors cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  Create account
                </button>
              </div>

              {authTab === 'signin' ? (
                <form onSubmit={handleSignInSubmit} noValidate className="flex flex-col gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                      Welcome back
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      Sign in with your campus account to open your study groups.
                    </p>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Campus email
                    </span>
                    <div className="relative flex items-center">
                      <Mail
                        className="w-[18px] h-[18px] absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="email"
                        required
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        placeholder="aarav.sharma@campus.edu.in"
                        inputMode="email"
                        className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline dark:placeholder:text-dark-outline focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Password
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(signInEmail);
                          setResetSent(false);
                          setResetOpen(true);
                        }}
                        className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative flex items-center">
                      <Lock
                        className="w-[18px] h-[18px] absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        autoComplete="current-password"
                        className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-10 pr-10 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 text-light-outline hover:text-light-on-surface dark:text-dark-outline dark:hover:text-dark-on-surface cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                        ) : (
                          <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </label>

                  {signInError && (
                    <div
                      role="alert"
                      className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
                    >
                      {signInError}
                    </div>
                  )}

                  <div className="pt-gutter-xs flex flex-col gap-gutter-sm">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors cursor-pointer"
                    >
                      <span className="font-label text-label-lg">Sign in to workspace</span>
                    </button>
                  </div>

                  {/* Quick Pilot Account Switcher */}
                  <div className="pt-2 flex flex-col gap-2">
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Quick pilot sign-in:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => switchDemoAccount('aarav.sharma@campus.edu.in')}
                        className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high font-label text-label-md transition-colors cursor-pointer"
                      >
                        Aarav (Owner)
                      </button>
                      <button
                        type="button"
                        onClick={() => switchDemoAccount('priya.nair@campus.edu.in')}
                        className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high font-label text-label-md transition-colors cursor-pointer"
                      >
                        Priya (Peer)
                      </button>
                      <button
                        type="button"
                        onClick={() => switchDemoAccount('ops@studyhub.edu.in')}
                        className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-tertiary dark:text-dark-tertiary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high font-label text-label-md transition-colors cursor-pointer"
                      >
                        Admin (Ops)
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegisterSubmit} noValidate className="flex flex-col gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                      Create student account
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                      Set up your profile to create or join study groups.
                    </p>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Full name
                    </span>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Priya Nair"
                      className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Campus email
                    </span>
                    <div className="relative flex items-center">
                      <Mail
                        className="w-[18px] h-[18px] absolute left-3.5 text-light-outline dark:text-dark-outline pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="student@campus.edu.in"
                        inputMode="email"
                        className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container pl-10 pr-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Program &amp; semester (optional)
                    </span>
                    <input
                      type="text"
                      value={regContext}
                      onChange={(e) => setRegContext(e.target.value)}
                      placeholder="B.Tech Computer Science · Semester 5"
                      className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Create password
                    </span>
                    <input
                      type="password"
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      autoComplete="new-password"
                      className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                    />
                  </label>

                  {regError && (
                    <div
                      role="alert"
                      className="p-3 rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
                    >
                      {regError}
                    </div>
                  )}

                  <div className="pt-gutter-xs">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors cursor-pointer"
                    >
                      <span className="font-label text-label-lg">Create account</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 pt-gutter-md">
              Protected by session authentication and group-level access checks.
            </p>
          </article>
        </section>
      </main>

      <footer className="w-full border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 py-gutter-md">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-wrap items-center justify-between gap-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="font-body text-body-sm">Collaborative Study Hub · MERN Academic Pilot</span>
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => navigate({ name: 'admin' })}
              className="font-body text-body-sm hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
            >
              Admin Console
            </button>
            <button
              type="button"
              onClick={() => setGuidelinesOpen(true)}
              className="font-body text-body-sm hover:text-light-primary dark:hover:text-dark-primary cursor-pointer"
            >
              Privacy &amp; Campus Guidelines
            </button>
          </div>
        </div>
      </footer>

      {/* Forgot Password Modal */}
      <Modal open={resetOpen} onClose={() => setResetOpen(false)} titleId="reset-modal-title">
        <form onSubmit={handleResetSubmit} className="flex flex-col gap-gutter-md">
          <h3 id="reset-modal-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Reset your password
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Enter your campus email to receive a password reset link.
          </p>
          <input
            type="email"
            required
            value={resetEmail}
            onChange={(e) => setResetEmail(e.target.value)}
            placeholder="aarav.sharma@campus.edu.in"
            className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
          />
          {resetSent && (
            <div className="p-3 rounded-md bg-success-container text-on-success-container font-body text-body-sm">
              Reset instructions sent if the account exists.
            </div>
          )}
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="px-gutter-md py-2 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-lg cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Send reset link
            </button>
          </div>
        </form>
      </Modal>

      {/* Privacy & Campus Guidelines Modal */}
      <Modal open={guidelinesOpen} onClose={() => setGuidelinesOpen(false)} titleId="guidelines-modal-title">
        <div className="flex flex-col gap-gutter-md">
          <h3 id="guidelines-modal-title" className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            Privacy &amp; Campus Guidelines
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            StudyHub is an academic pilot workspace. Study groups are private by default and accessible only to invited members.
          </p>
          <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant list-disc pl-5">
            <li>Share only authorized course notes, study guides, and academic links.</li>
            <li>Uploaded resources must remain under 10 MB (PDF, DOCX, PNG).</li>
            <li>Moderation actions are logged in an operator audit trail without exposing private content.</li>
          </ul>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setGuidelinesOpen(false)}
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
