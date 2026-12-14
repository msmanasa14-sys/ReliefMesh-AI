import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { ReliefProvider, useRelief } from './context/ReliefContext';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { HomePage } from './pages/HomePage';
import { OperatorLoginPage } from './pages/OperatorLoginPage';
import { RescueMapPage } from './pages/RescueMapPage';
import { RescueTeamsPage } from './pages/RescueTeamsPage';
import { SosPortalPage } from './pages/SosPortalPage';
import { TrackRequestPage } from './pages/TrackRequestPage';
import { VoiceAssistantPage } from './pages/VoiceAssistantPage';
import { VoiceNotesPage } from './pages/VoiceNotesPage';

function PageRouter() {
  const { currentPage, authUser, isAuthChecking } = useRelief();

  const isOperator = authUser?.role === 'operator';
  const isOperatorRoute =
    currentPage === 'operator-login' ||
    currentPage === 'command' ||
    currentPage === 'map' ||
    currentPage === 'teams' ||
    currentPage === 'voice-notes';

  if (isOperatorRoute && isAuthChecking) {
    return (
      <div className="flex items-center justify-center py-20 gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
        <span>Verifying Rescue Operator session...</span>
      </div>
    );
  }

  switch (currentPage) {
    case 'home':
      return <HomePage />;
    case 'sos':
      return <SosPortalPage />;
    case 'voice-assistant':
      return <VoiceAssistantPage />;
    case 'track':
      return <TrackRequestPage />;
    case 'operator-login':
      return isOperator ? <CommandCenterPage /> : <OperatorLoginPage />;
    case 'command':
      return isOperator ? <CommandCenterPage /> : <OperatorLoginPage />;
    case 'map':
      return isOperator ? <RescueMapPage /> : <OperatorLoginPage />;
    case 'teams':
      return isOperator ? <RescueTeamsPage /> : <OperatorLoginPage />;
    case 'voice-notes':
      return isOperator ? <VoiceNotesPage /> : <OperatorLoginPage />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  return (
    <ReliefProvider>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppShell>
        <PageRouter />
      </AppShell>
    </ReliefProvider>
  );
}
