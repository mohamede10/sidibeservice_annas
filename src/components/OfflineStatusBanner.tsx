'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { WifiOff, RefreshCw, CloudUpload, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { getPendingSalesCount, syncPendingSales } from '@/lib/offlineSalesQueue';

/**
 * Bandeau global de connectivité :
 * - indique le mode hors ligne ;
 * - affiche les ventes POS en attente ;
 * - synchronise automatiquement les ventes dès le retour d'Internet.
 */
export default function OfflineStatusBanner() {
  const { showSuccess, showWarning } = useToast();
  const [isOnline, setIsOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPending = useCallback(() => {
    setPendingCount(getPendingSalesCount());
  }, []);

  const runSync = useCallback(
    async (notify = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        refreshPending();
        return;
      }
      const count = getPendingSalesCount();
      if (count === 0) {
        refreshPending();
        return;
      }
      setIsSyncing(true);
      try {
        const result = await syncPendingSales();
        refreshPending();
        if (result.synced > 0) {
          showSuccess(
            `${result.synced} vente(s) hors ligne synchronisée(s) avec le serveur.`,
            'Synchronisation terminée'
          );
        } else if (notify && result.failed > 0) {
          showWarning(
            "Certaines ventes hors ligne n'ont pas pu être synchronisées. Elles restent en attente.",
            'Synchronisation en attente'
          );
        }
      } catch (error) {
        console.error('Erreur synchronisation ventes hors ligne:', error);
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshPending, showSuccess, showWarning]
  );

  useEffect(() => {
    setIsOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    refreshPending();
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      void runSync(false);
    }

    const handleOnline = () => {
      setIsOnline(true);
      void runSync(true);
    };
    const handleOffline = () => {
      setIsOnline(false);
      refreshPending();
    };
    const handleQueueChange = () => refreshPending();

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('sidibe-pending-sales-changed', handleQueueChange);

    const interval = setInterval(() => {
      refreshPending();
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        void runSync(false);
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('sidibe-pending-sales-changed', handleQueueChange);
      clearInterval(interval);
    };
  }, [refreshPending, runSync]);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:right-auto sm:max-w-xl z-[95] pointer-events-none">
      <div
        className={`pointer-events-auto rounded-2xl border px-4 py-2.5 shadow-2xl backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 text-xs ${
          !isOnline
            ? 'bg-amber-950/95 border-amber-500/50 text-amber-100'
            : 'bg-sky-950/95 border-sky-500/50 text-sky-100'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          ) : isSyncing ? (
            <RefreshCw className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
          ) : pendingCount > 0 ? (
            <CloudUpload className="w-4 h-4 text-sky-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="leading-snug">
            {!isOnline ? (
              <>
                <strong>Mode hors ligne</strong> — l&apos;application reste utilisable
                (consultation et ventes POS).
                {pendingCount > 0 && (
                  <> {pendingCount} vente(s) en attente de synchronisation.</>
                )}
              </>
            ) : isSyncing ? (
              'Synchronisation des ventes hors ligne...'
            ) : (
              <>{pendingCount} vente(s) hors ligne en attente de synchronisation.</>
            )}
          </span>
        </div>

        {isOnline && pendingCount > 0 && !isSyncing && (
          <button
            type="button"
            onClick={() => void runSync(true)}
            className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] transition-colors"
          >
            Synchroniser maintenant
          </button>
        )}
      </div>
    </div>
  );
}
