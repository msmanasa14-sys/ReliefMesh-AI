import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckSquare,
  Info,
  Mic,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useRelief } from '../context/ReliefContext';

export function HomePage() {
  const { t, navigate, authUser, citizenReceipts, setSelectedTrackingId } = useRelief();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [opsImgFailed, setOpsImgFailed] = useState(false);

  return (
    <div className="space-y-8">
      {/* Prototype Disclaimer Banner */}
      <section
        aria-label={t.prototypeDisclaimerTitle}
        className="rounded-xl border border-amber-300 bg-amber-50/90 px-5 py-4 text-amber-950"
      >
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-amber-950">
              {t.prototypeDisclaimerTitle}
            </h2>
            <p className="text-sm text-amber-900 leading-relaxed">
              {t.prototypeDisclaimerBody}
            </p>
          </div>
        </div>
      </section>

      {/* Hero Split Section */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-wide text-teal-700">
                {t.brandName} · {t.tagline}
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
                {t.home.heroTitle}
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                {t.home.heroSubtitle}
              </p>
            </div>

            {/* Large Accessible Primary Citizen Actions */}
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('sos')}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-base shadow-xs transition-colors min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 cursor-pointer"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{t.home.ctaEmergency}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('voice-assistant')}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-base shadow-xs transition-colors min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 cursor-pointer"
              >
                <Mic className="w-5 h-5 shrink-0" />
                <span>{t.home.ctaVoice}</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('track')}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white font-semibold text-base shadow-xs transition-colors min-h-[52px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer"
              >
                <Search className="w-5 h-5 shrink-0" />
                <span>{t.home.ctaTrack}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] bg-[#0B192C]">
            {!heroImgFailed ? (
              <img
                src="/src/assets/images/hero_flood_response_1797152761387.jpg"
                alt="Flood emergency rescue boat team navigating flooded neighborhood"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-slate-200 bg-slate-900">
                <ShieldAlert className="w-12 h-12 text-orange-500 mb-3" />
                <p className="text-sm font-medium">{t.brandName}</p>
                <p className="text-xs text-slate-400 mt-1">{t.tagline}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Anonymous Device Recovery Banner for Submitted Citizen SOS Requests */}
      {citizenReceipts.length > 0 && (
        <section className="rounded-2xl border border-teal-200 bg-teal-50/80 p-5 sm:p-6 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-teal-950">{t.home.recentSavedTitle}</h2>
              <p className="text-xs sm:text-sm text-teal-800">{t.home.recentSavedSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('track')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{t.home.ctaTrack}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {citizenReceipts.slice(0, 5).map((receipt) => (
              <button
                key={receipt.id}
                type="button"
                onClick={() => {
                  setSelectedTrackingId(receipt.id);
                  navigate('track');
                }}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-teal-300 bg-white hover:bg-teal-100 text-xs font-mono font-bold text-slate-900 cursor-pointer"
              >
                <span>{receipt.id}</span>
                <span className="font-sans font-normal text-slate-600 truncate max-w-[160px]">
                  {receipt.locationLabel}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* How It Works */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.home.howItWorksTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {t.home.howItWorksSteps.map((step, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
            >
              <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Key Features & Emergency Reporting Instructions */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">{t.home.featuresTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {t.home.features.map((feat, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-2"
              >
                <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">{t.home.instructionsTitle}</h2>
          <ul className="space-y-3">
            {t.home.instructions.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                <CheckSquare className="w-4 h-4 text-teal-600 shrink-0 mt-1" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Operations Command Preview */}
      <section className="rounded-2xl border border-slate-200 bg-[#0B192C] text-white overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-4">
            <h2 className="text-2xl font-bold tracking-tight text-balance">
              {t.home.operationsPreviewTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {t.home.operationsPreviewDesc}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() =>
                  navigate(authUser?.role === 'operator' ? 'command' : 'operator-login')
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <span>{t.home.openCommandDemo}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 relative min-h-[220px] bg-slate-900">
            {!opsImgFailed ? (
              <img
                src="/src/assets/images/rescue_operations_desk_1797152762241.jpg"
                alt="Emergency rescue coordination center workstation"
                referrerPolicy="no-referrer"
                onError={() => setOpsImgFailed(true)}
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-slate-400 text-sm">
                {t.nav.command}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
