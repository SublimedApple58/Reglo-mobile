import React, { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { useSession } from '../../../src/context/SessionContext';
import { useSwapEnabled } from '../../../src/hooks/useSwapEnabled';
import { openPassaguida } from '../../../src/utils/openPassaguida';

/**
 * Piano 008: la vecchia pagina degli scambi non c'è più. I link vecchi
 * (`/home/swaps`) portano alla tab «Passaguida»; senza Passaguida, alla Home.
 */
export default function SwapsRoute() {
  const { autoscuolaRole } = useSession();
  const { enabled: swapEnabled, loading: swapLoading } = useSwapEnabled();
  const router = useRouter();
  const canAccess = autoscuolaRole === 'STUDENT' && swapEnabled;

  useEffect(() => {
    if (swapLoading) return;
    // Prima si toglie questa pagina vuota dallo stack della Home, poi si va alla tab.
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
    if (canAccess) openPassaguida(router);
  }, [swapLoading, canAccess, router]);

  return null;
}
