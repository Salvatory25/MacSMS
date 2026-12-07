import React, { Suspense, lazy, useState } from 'react';
import type { AppRouteKey } from '@/components/layout/AppShell';
import { LandingPage } from '@/modules/landing/LandingPage';

const MacRollWorkspace = lazy(() => import('@/components/layout/MacRollWorkspace'));

export function App() {
  const [showLandingPage, setShowLandingPage] = useState<boolean>(true);
  const [activeRoute, setActiveRoute] = useState<AppRouteKey>('dashboard');

  const handleEnterWorkspace = (initialRoute: AppRouteKey = 'dashboard') => {
    setActiveRoute(initialRoute);
    setShowLandingPage(false);
  };

  if (showLandingPage) {
    return <LandingPage onEnterWorkspace={handleEnterWorkspace} />;
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs font-semibold text-slate-600">
          Loading workspace...
        </div>
      }
    >
      <MacRollWorkspace
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        onBackToLanding={() => setShowLandingPage(true)}
      />
    </Suspense>
  );
}

export default App;
