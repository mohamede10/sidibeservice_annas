'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw, Store, Wifi } from 'lucide-react';

/**
 * Page de secours affichée par le service worker lorsqu'une page demandée
 * n'a pas encore été mise en cache et que l'appareil est hors ligne.
 */
export default function OfflinePage() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const update = () => setIsOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl border border-amber-500/30 bg-slate-950/90 p-8 text-center shadow-2xl shadow-black/50">
        <div className="mx-auto mb-5 w-16 h-16 flex items-center justify-center border-2 border-amber-500/50 bg-amber-500/10">
          {isOnline ? (
            <Wifi className="w-8 h-8 text-emerald-400" />
          ) : (
            <WifiOff className="w-8 h-8 text-amber-400" />
          )}
        </div>

        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-2">
          Sidibe Multi-Services
        </p>
        <h1 className="text-2xl font-black text-white mb-2">
          {isOnline ? 'Reconnexion rétablie' : 'Vous êtes hors ligne'}
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          {isOnline
            ? 'Vous pouvez recharger la page pour profiter de la dernière version.'
            : "Cette page n'a pas encore été enregistrée sur cet appareil. Les pages déjà visitées, la boutique et le Point de Vente (POS) restent utilisables hors ligne. Vos ventes POS seront synchronisées automatiquement dès le retour d'Internet."}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Réessayer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/boutique';
            }}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Store className="w-4 h-4 text-amber-400" />
            <span>Aller à la boutique</span>
          </button>
        </div>
      </div>
    </main>
  );
}
