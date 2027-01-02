'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import Image from 'next/image';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  Check,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useSettings } from '@/contexts/SettingsContext';

type Particle = {
  width: number;
  height: number;
  left: string;
  top: string;
  background: string;
  boxShadow: string;
  animateX: number;
  duration: number;
  delay: number;
};

type SideParticle = {
  position: string;
  top: string;
  animateY: number;
  animateX: number;
  duration: number;
  delay: number;
};

/** Machine à états de l'animation de connexion (carte retournée). */
type LoginPhase = 'idle' | 'opening' | 'success' | 'error';

type UnlockPhase = Exclude<LoginPhase, 'idle'>;

/** Cadenas animé : fermé pendant la vérification, s'ouvre au succès, vibre en cas d'erreur. */
function AnimatedPadlock({ state }: { state: UnlockPhase }) {
  const open = state === 'success';
  const error = state === 'error';
  const color = open ? '#34d399' : error ? '#fb7185' : '#fbbf24';

  return (
    <motion.div
      animate={
        error
          ? { x: [0, -13, 13, -10, 10, -6, 6, 0], rotate: [0, -4, 4, -3, 3, -1, 1, 0] }
          : { x: 0, rotate: 0 }
      }
      transition={
        error
          ? { duration: 0.7, repeat: Infinity, repeatDelay: 0.25, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 260, damping: 18 }
      }
      className="relative"
      style={{ color, filter: `drop-shadow(0 0 22px ${color}88)` }}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center">
        {/* Anse du cadenas (pivot autour de la charnière gauche) */}
        <motion.div
          className="relative z-0 h-11 w-[52px] rounded-t-[26px] border-[7px] border-b-0 border-current"
          style={{ transformOrigin: 'left bottom' }}
          animate={open ? { rotate: -34, y: -4, x: -6 } : { rotate: 0, y: 0, x: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 13 }}
        />
        {/* Corps du cadenas + trou de clé */}
        <div className="relative z-10 -mt-[9px] flex h-[68px] w-[88px] items-center justify-center rounded-[20px] border-[7px] border-current bg-slate-950/80">
          <div className="flex flex-col items-center">
            <span className="h-4 w-4 rounded-full bg-current" />
            <span className="-mt-[3px] h-5 w-[7px] rounded-b-[4px] bg-current" />
          </div>
        </div>
      </div>

      {/* Pastille de validation à l'ouverture */}
      {open && (
        <motion.span
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 14, delay: 0.28 }}
          className="absolute -bottom-2 -right-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/50"
        >
          <Check className="h-6 w-6" strokeWidth={4} />
        </motion.span>
      )}
    </motion.div>
  );
}

/** Face arrière de la carte : message, cadenas, points orbitants et retours d'état. */
function LoginUnlockFace({
  phase,
  errorMessage,
  logoUrl,
  companyName,
}: {
  phase: UnlockPhase;
  errorMessage?: string;
  logoUrl: string;
  companyName: string;
}) {
  const isSuccess = phase === 'success';
  const isError = phase === 'error';
  const accent = isSuccess ? '#34d399' : isError ? '#fb7185' : '#fbbf24';

  const title = isSuccess ? 'Espace ouvert !' : isError ? 'Accès refusé' : 'Nous ouvrons votre espace';
  const subtitle = isSuccess
    ? 'Redirection vers votre espace…'
    : isError
      ? errorMessage || 'Login ou mot de passe incorrect.'
      : 'Vérification sécurisée de vos accès…';

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center px-6 py-10 text-center sm:px-10">
      {/* Halo lumineux central */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: `radial-gradient(circle, ${accent}26 0%, transparent 70%)` }}
      />

      {/* Marque compacte */}
      <div className="relative mb-5 flex flex-col items-center gap-2">
        <div className="relative h-14 w-14 overflow-hidden rounded-2xl border-2 border-amber-500/40 bg-amber-500/10 shadow-lg shadow-amber-500/20">
          <Image src={logoUrl} alt="" fill unoptimized sizes="56px" className="object-cover" />
        </div>
        <p className="text-[11px] font-black uppercase tracking-[0.28em] text-amber-400/90">
          {companyName}
        </p>
      </div>

      {/* Cadenas + points animés qui orbitent autour */}
      <div className="relative flex h-48 w-48 items-center justify-center">
        <motion.div
          className="absolute inset-0"
          animate={{ rotate: 360 }}
          transition={{ duration: isError ? 9 : 4.5, repeat: Infinity, ease: 'linear' }}
        >
          {Array.from({ length: 10 }).map((_, i) => {
            const angle = (i / 10) * Math.PI * 2;
            const left = 50 + 46 * Math.cos(angle);
            const top = 50 + 46 * Math.sin(angle);
            return (
              <span
                key={i}
                className="absolute h-2.5 w-2.5 rounded-full"
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  transform: 'translate(-50%, -50%)',
                  background: accent,
                  boxShadow: `0 0 10px ${accent}`,
                }}
              />
            );
          })}
        </motion.div>

        <AnimatedPadlock state={phase} />
      </div>

      <motion.h2
        key={title}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative mt-6 text-2xl font-black leading-tight text-white sm:text-3xl"
      >
        {title}
      </motion.h2>

      <p
        className={`relative mt-2 max-w-xs text-sm font-semibold leading-relaxed ${
          isError ? 'text-rose-300' : 'text-slate-400'
        }`}
      >
        {subtitle}
      </p>

      {/* Trois points de chargement rebondissants */}
      {phase === 'opening' && (
        <div className="relative mt-5 flex items-center gap-2" aria-label="Chargement">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-3 w-3 rounded-full bg-amber-400"
              animate={{ y: [0, -9, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }}
            />
          ))}
        </div>
      )}

      {/* Confirmation succès */}
      {isSuccess && (
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 15 }}
          className="relative mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-sm font-black text-emerald-300"
        >
          <Check className="h-4 w-4" strokeWidth={3.5} />
          Accès autorisé
        </motion.div>
      )}

      {/* Indication de retour en cas d'erreur */}
      {isError && (
        <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.25em] text-slate-500">
          Retour au formulaire…
        </p>
      )}
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { showError, showSuccess } = useToast();
  const { settings } = useSettings();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Animation de la carte : idle (formulaire) -> opening (cadenas) -> success / error
  const [phase, setPhase] = useState<LoginPhase>('idle');
  const [flipped, setFlipped] = useState(false);
  const [faceError, setFaceError] = useState('');
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  // ✅ État pour les particules générées côté client uniquement
  const [particles, setParticles] = useState<Particle[]>([]);
  const [leftParticles, setLeftParticles] = useState<SideParticle[]>([]);
  const [rightParticles, setRightParticles] = useState<SideParticle[]>([]);
  const [mounted, setMounted] = useState(false);

  // Nettoyage des minuteurs d'animation si la page se démonte
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    // Génération des particules UNIQUEMENT après hydratation côté client
    const generated: Particle[] = [...Array(40)].map((_, i) => ({
      width: Math.random() * 6 + 2,
      height: Math.random() * 6 + 2,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      background:
        i % 4 === 0
          ? 'rgba(251,191,36,0.9)'
          : i % 4 === 1
            ? 'rgba(59,130,246,0.8)'
            : i % 4 === 2
              ? 'rgba(168,85,247,0.8)'
              : 'rgba(16,185,129,0.8)',
      boxShadow:
        i % 4 === 0
          ? '0 0 10px rgba(251,191,36,0.8)'
          : i % 4 === 1
            ? '0 0 10px rgba(59,130,246,0.8)'
            : i % 4 === 2
              ? '0 0 10px rgba(168,85,247,0.8)'
              : '0 0 10px rgba(16,185,129,0.8)',
      animateX: Math.random() * 60 - 30,
      duration: Math.random() * 6 + 4,
      delay: Math.random() * 5,
    }));

    const generatedLeft: SideParticle[] = [...Array(10)].map(() => ({
      position: `${Math.random() * 15}%`,
      top: `${Math.random() * 100}%`,
      animateY: -100,
      animateX: 60,
      duration: Math.random() * 4 + 3,
      delay: Math.random() * 4,
    }));

    const generatedRight: SideParticle[] = [...Array(10)].map(() => ({
      position: `${Math.random() * 15}%`,
      top: `${Math.random() * 100}%`,
      animateY: 100,
      animateX: -60,
      duration: Math.random() * 4 + 3,
      delay: Math.random() * 4,
    }));

    setParticles(generated);
    setLeftParticles(generatedLeft);
    setRightParticles(generatedRight);
    setMounted(true);
  }, []);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || phase !== 'idle') return;
    if (!username.trim() || !password.trim()) {
      showError('Veuillez renseigner votre identifiant et votre mot de passe.', 'Champs requis');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setFaceError('');
    // La carte se retourne immédiatement sur l'animation du cadenas.
    setPhase('opening');
    setFlipped(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: username, password }),
      });

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && data.user) {
        // Cadenas qui s'ouvre puis entrée dans l'espace correspondant au rôle.
        setPhase('success');
        schedule(() => {
          login(data.user);
          showSuccess('Connexion réussie. Bienvenue.', 'Authentifié');
          router.push('/');
        }, 1500);
        return;
      }

      const msg = data?.error || 'Identifiant ou mot de passe incorrect';
      // Message affiché sur la face animée (formulation demandée).
      const faceMsg =
        res.status === 403
          ? msg
          : res.status >= 500
            ? 'Serveur momentanément indisponible, réessayez.'
            : 'Login ou mot de passe incorrect.';

      setErrorMsg(msg);
      setFaceError(faceMsg);
      showError(msg, 'Connexion refusée');
      // Le cadenas reste fermé et vibre, puis la carte revient au formulaire.
      setPhase('error');
      // Laisser vibrer le cadenas, puis retourner la carte sur le formulaire
      // en conservant la face d'erreur pendant le demi-tour.
      schedule(() => {
        setFlipped(false);
        schedule(() => {
          setPhase('idle');
          setLoading(false);
        }, 850);
      }, 2300);
    } catch {
      const msg = 'Erreur de connexion au serveur. Vérifiez votre connexion internet.';
      setErrorMsg(msg);
      setFaceError('Problème de connexion au serveur.');
      showError(msg, 'Erreur réseau');
      setPhase('error');
      // Laisser vibrer le cadenas, puis retourner la carte sur le formulaire
      // en conservant la face d'erreur pendant le demi-tour.
      schedule(() => {
        setFlipped(false);
        schedule(() => {
          setPhase('idle');
          setLoading(false);
        }, 850);
      }, 2300);
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* ===== ANIMATIONS DE FOND DERRIÈRE LE FORMULAIRE ===== */}

      {/* Grille animée en perspective */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.07]">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(251,191,36,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(251,191,36,0.3) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
            animation: 'gridMove 20s linear infinite',
          }}
        />
      </div>

      {/* ===== COLONNES LUMINEUSES VERTICALES (GAUCHE & DROITE) ===== */}
      <motion.div
        className="absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-transparent via-amber-400 to-transparent pointer-events-none"
        animate={{
          opacity: [0.2, 1, 0.2],
          scaleY: [0.8, 1, 0.8],
          boxShadow: [
            '0 0 10px rgba(251,191,36,0.3)',
            '0 0 30px rgba(251,191,36,0.9)',
            '0 0 10px rgba(251,191,36,0.3)',
          ],
        }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-transparent via-blue-400 to-transparent pointer-events-none"
        animate={{
          opacity: [0.2, 1, 0.2],
          scaleY: [0.8, 1, 0.8],
          boxShadow: [
            '0 0 10px rgba(59,130,246,0.3)',
            '0 0 30px rgba(59,130,246,0.9)',
            '0 0 10px rgba(59,130,246,0.3)',
          ],
        }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
      />

      {/* ===== ORBES LATÉRAUX GAUCHE (AMBRE) ===== */}
      <motion.div
        className="absolute -left-32 top-1/4 w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(251,191,36,0.45) 0%, rgba(251,191,36,0.1) 40%, transparent 70%)',
          filter: 'blur(40px)',
        }}
        animate={{
          x: [0, 80, 0],
          y: [0, -60, 0],
          scale: [1, 1.4, 1],
          opacity: [0.5, 1, 0.5],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -left-20 bottom-1/4 w-[300px] h-[300px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(168,85,247,0.4) 0%, rgba(168,85,247,0.1) 40%, transparent 70%)',
          filter: 'blur(40px)',
        }}
        animate={{
          x: [0, 120, 0],
          y: [0, 80, 0],
          scale: [1.2, 0.9, 1.2],
          opacity: [0.6, 1, 0.6],
        }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
      />

      {/* ===== ORBES LATÉRAUX DROITE (BLEU) ===== */}
      <motion.div
        className="absolute -right-32 top-1/3 w-[400px] h-[400px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(59,130,246,0.45) 0%, rgba(59,130,246,0.1) 40%, transparent 70%)',
          filter: 'blur(40px)',
        }}
        animate={{
          x: [0, -80, 0],
          y: [0, 60, 0],
          scale: [1, 1.4, 1],
          opacity: [0.5, 1, 0.5],
        }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut', delay: 0.7 }}
      />
      <motion.div
        className="absolute -right-20 bottom-1/3 w-[300px] h-[300px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(circle, rgba(16,185,129,0.4) 0%, rgba(16,185,129,0.1) 40%, transparent 70%)',
          filter: 'blur(40px)',
        }}
        animate={{
          x: [0, -120, 0],
          y: [0, -80, 0],
          scale: [1.1, 0.8, 1.1],
          opacity: [0.6, 1, 0.6],
        }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
      />

      {/* ===== LIGNES DE SCAN HORIZONTALES ===== */}
      <motion.div
        className="absolute left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-amber-400 to-transparent pointer-events-none"
        style={{ boxShadow: '0 0 15px rgba(251,191,36,0.8)' }}
        animate={{
          top: ['0%', '100%'],
          opacity: [0, 1, 1, 0],
        }}
        transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
      />
      <motion.div
        className="absolute left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-blue-400 to-transparent pointer-events-none"
        style={{ boxShadow: '0 0 15px rgba(59,130,246,0.8)' }}
        animate={{
          top: ['100%', '0%'],
          opacity: [0, 1, 1, 0],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'linear', delay: 2 }}
      />

      {/* ===== ANNEAUX LATÉRAUX PULSANTS ===== */}
      <motion.div
        className="absolute -left-40 top-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full border-2 border-amber-500/20 pointer-events-none"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.3, 0.8, 0.3],
          rotate: 360,
        }}
        transition={{
          scale: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
          opacity: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 30, repeat: Infinity, ease: 'linear' },
        }}
      />
      <motion.div
        className="absolute -right-40 top-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full border-2 border-blue-500/20 pointer-events-none"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.3, 0.8, 0.3],
          rotate: -360,
        }}
        transition={{
          scale: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
          opacity: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 30, repeat: Infinity, ease: 'linear' },
        }}
      />

      {/* ===== Cercles lumineux animés ===== */}
      <motion.div
        className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-amber-500/20 rounded-full blur-3xl pointer-events-none"
        animate={{
          scale: [1, 1.3, 1],
          opacity: [0.3, 0.7, 0.3],
          x: [0, 50, 0],
          y: [0, -30, 0],
        }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-blue-500/20 rounded-full blur-3xl pointer-events-none"
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.4, 0.2, 0.4],
          x: [0, -60, 0],
          y: [0, 40, 0],
        }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-500/10 rounded-full blur-3xl pointer-events-none"
        animate={{
          scale: [1, 1.4, 1],
          opacity: [0.2, 0.5, 0.2],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* ===== PARTICULES FLOTTANTES — rendues uniquement après mount ===== */}
      {mounted &&
        particles.map((p, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full pointer-events-none"
            style={{
              width: p.width,
              height: p.height,
              left: p.left,
              top: p.top,
              background: p.background,
              boxShadow: p.boxShadow,
            }}
            animate={{
              y: [0, -60, 0],
              x: [0, p.animateX, 0],
              opacity: [0, 1, 0],
              scale: [0, 1.5, 0],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: 'easeInOut',
            }}
          />
        ))}

      {/* ===== PARTICULES LATÉRALES GAUCHE — rendues uniquement après mount ===== */}
      {mounted &&
        leftParticles.map((p, i) => (
          <motion.div
            key={`left-${i}`}
            className="absolute rounded-full pointer-events-none"
            style={{
              width: 6,
              height: 6,
              left: p.position,
              top: p.top,
              background: 'rgba(251,191,36,1)',
              boxShadow: '0 0 20px rgba(251,191,36,1)',
            }}
            animate={{
              y: [0, p.animateY, 0],
              x: [0, p.animateX, 0],
              opacity: [0, 1, 0],
              scale: [0, 2, 0],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: 'easeInOut',
            }}
          />
        ))}

      {/* ===== PARTICULES LATÉRALES DROITE — rendues uniquement après mount ===== */}
      {mounted &&
        rightParticles.map((p, i) => (
          <motion.div
            key={`right-${i}`}
            className="absolute rounded-full pointer-events-none"
            style={{
              width: 6,
              height: 6,
              right: p.position,
              top: p.top,
              background: 'rgba(59,130,246,1)',
              boxShadow: '0 0 20px rgba(59,130,246,1)',
            }}
            animate={{
              y: [0, p.animateY, 0],
              x: [0, p.animateX, 0],
              opacity: [0, 1, 0],
              scale: [0, 2, 0],
            }}
            transition={{
              duration: p.duration,
              repeat: Infinity,
              delay: p.delay,
              ease: 'easeInOut',
            }}
          />
        ))}

      {/* Anneaux orbitaux autour du formulaire */}
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] rounded-full border border-amber-500/15 pointer-events-none hidden lg:block"
        animate={{ rotate: 360 }}
        transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-amber-400/80 rounded-full blur-sm" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-amber-400/60 rounded-full blur-sm" />
      </motion.div>
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full border border-blue-500/15 pointer-events-none hidden lg:block"
        animate={{ rotate: -360 }}
        transition={{ duration: 45, repeat: Infinity, ease: 'linear' }}
      >
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-blue-400/80 rounded-full blur-sm" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-blue-400/60 rounded-full blur-sm" />
      </motion.div>

      {/* Lueur pulsante derrière la carte */}
      <motion.div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] rounded-full pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(251,191,36,0.15) 0%, rgba(59,130,246,0.1) 40%, transparent 70%)',
        }}
        animate={{
          scale: [1, 1.15, 1],
          opacity: [0.5, 0.9, 0.5],
        }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* ===== CARTE DE LOGIN RETOURNABLE (formulaire <-> ouverture de session) ===== */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, type: 'spring' }}
        className="w-full max-w-lg relative z-10"
        style={{ perspective: 2200 }}
      >
        <motion.div
          className="relative w-full"
          style={{ transformStyle: 'preserve-3d' }}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* ===== FACE AVANT : FORMULAIRE DE CONNEXION ===== */}
          <div
            className="glass-panel rounded-3xl border border-amber-500/20 shadow-2xl shadow-amber-500/10 overflow-hidden relative"
            style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
          >
        <div className="p-6 sm:p-10 flex flex-col justify-between space-y-6">
          <div>
            {/* Brand Header */}
            <div className="flex flex-col items-center text-center mb-6">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.8, type: 'spring', delay: 0.2 }}
                whileHover={{ scale: 1.08, rotate: 5 }}
                className="relative w-24 h-24 sm:w-28 sm:h-28 overflow-hidden border-2 border-amber-500/50 bg-gradient-to-br from-amber-500/20 to-amber-600/5 flex items-center justify-center shadow-2xl shadow-amber-500/30 mb-4"
              >
                <motion.div
                  className="absolute inset-0 bg-amber-400/20"
                  animate={{ scale: [1, 1.2, 1], opacity: [0.4, 0.8, 0.4] }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                />
                <Image
                  src={settings.logoUrl || '/img/logo.jpeg'}
                  alt={settings.companyName || 'Logo Sidibe Services'}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 96px, 112px"
                  priority
                  className="object-cover relative z-10"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                {/* Brand Header<Sparkles className="w-10 h-10 text-amber-400 relative z-20" /> */}
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.5 }}
                className="text-2xl sm:text-3xl font-extrabold text-white tracking-wide flex items-center justify-center gap-2"
              >
                SIDIBE <span className="text-gold-gradient">SERVICES</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6, duration: 0.5 }}
                className="text-xs text-slate-400 mt-1"
              >
                Commerce Général
              </motion.p>
            </div>

            {/* Form */}
            <form onSubmit={handleManualLogin} className="mt-6 space-y-4">
              <div>
                <label className="text-xl font-semibold text-slate-300 block mb-1">
                  Nom d&apos;utilisateur
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin ou vendeur.ville"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-900/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="text-xl font-semibold text-slate-300 block mb-1">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-900/90 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs text-center font-medium">
                  {errorMsg}
                </div>
              )}

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl btn-gold text-sm font-black flex items-center justify-center gap-2 shadow-xl mt-6"
              >
                {loading ? (
                  <span>Authentification en cours...</span>
                ) : (
                  <>
                    <span>Accéder à la Session</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </form>

            <div className="mt-4 pt-3 border-t border-slate-800/60 text-center">
              <Link
                href="/boutique"
                className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400/90 hover:text-amber-300 transition-colors"
              >
                ← Visiter la Boutique en Ligne
              </Link>
            </div>
          </div>
          <div className="pt-4 border-t border-slate-800/80 text-center text-xs text-slate-500">
            Développer par COTECH SERVICES
          </div>
          <div className="pt-4 border-t border-slate-800/80 text-center text-xs text-slate-500">
            Système multi-points de vente • Sidibe Services v1.0
          </div>
        </div>
          </div>

          {/* ===== FACE ARRIÈRE : ANIMATION D'OUVERTURE DE SESSION ===== */}
          <div
            className="absolute inset-0 rounded-3xl border border-amber-500/20 bg-slate-950/95 backdrop-blur-xl shadow-2xl shadow-amber-500/10 overflow-hidden"
            style={{
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            aria-live="polite"
          >
            <LoginUnlockFace
              phase={phase === 'idle' ? 'opening' : phase}
              errorMessage={faceError}
              logoUrl={settings.logoUrl || '/img/logo.jpeg'}
              companyName={settings.companyName || 'SIDIBE SERVICES'}
            />
          </div>
        </motion.div>
      </motion.div>

      {/* Keyframes pour la grille animée */}
      <style jsx global>{`
        @keyframes gridMove {
          0% {
            background-position: 0 0;
          }
          100% {
            background-position: 60px 60px;
          }
        }
      `}</style>
    </div>
  );
}
