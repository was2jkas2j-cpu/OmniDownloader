import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Globe,
  HardDrive,
  Laptop,
  Send,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { SITE_ASSETS } from '../data/presets';
import {
  DesktopPackageInfo,
  DesktopPlatform,
  NavView,
  SoftwareCatalogResponse,
  ToastMessage,
} from '../types/downloader';
import { formatBytesFr } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface WebsiteViewProps {
  activeDownloadsCount: number;
  onEnterApp: (targetView?: NavView) => void;
  onStartUrlAndOpenApp: (rawUrl: string) => Promise<void>;
  onNotify: (message: string, type?: ToastMessage['type']) => void;
}

const PLATFORM_NAMES: Record<DesktopPlatform, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
};

export function WebsiteView({
  activeDownloadsCount,
  onEnterApp,
  onStartUrlAndOpenApp,
  onNotify,
}: WebsiteViewProps) {
  const [quickUrl, setQuickUrl] = useState('');
  const [packages, setPackages] = useState<DesktopPackageInfo[]>([]);
  const [heroImgError, setHeroImgError] = useState(false);
  const [desktopImgError, setDesktopImgError] = useState(false);

  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactOrg, setContactOrg] = useState('');
  const [contactPlan, setContactPlan] = useState<'particulier' | 'equipe' | 'entreprise'>('equipe');
  const [contactMessage, setContactMessage] = useState('');
  const [submittingContact, setSubmittingContact] = useState(false);
  const [contactReference, setContactReference] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/software/packages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SoftwareCatalogResponse | null) => {
        if (active && data?.packages) {
          setPackages(data.packages);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleQuickLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickUrl.trim();
    if (!cleaned) {
      onEnterApp('dashboard');
      return;
    }
    await onStartUrlAndOpenApp(cleaned);
    setQuickUrl('');
  };

  const handleDownloadDesktop = (pkg: DesktopPackageInfo) => {
    const link = document.createElement('a');
    link.href = `/api/software/download/${encodeURIComponent(pkg.platform)}`;
    link.download = pkg.filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    onNotify(`Archive lancée : ${pkg.filename}`, 'success');
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactReference(null);
    setSubmittingContact(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName,
          email: contactEmail,
          organization: contactOrg,
          plan: contactPlan,
          message: contactMessage,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        referenceId?: string;
      };
      if (!res.ok) {
        setContactError(data.error ?? 'Veuillez vérifier les informations saisies.');
      } else {
        setContactReference(data.referenceId ?? 'OMNI-OK');
        setContactName('');
        setContactEmail('');
        setContactOrg('');
        setContactMessage('');
        onNotify('Demande enregistrée avec succès.', 'success');
      }
    } catch {
      setContactError('Impossible de joindre le serveur Express.');
    } finally {
      setSubmittingContact(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1326] text-slate-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-[#0b1326]/95 backdrop-blur border-b border-[#192237]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/25 shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <span className="font-bold text-lg tracking-tight text-white whitespace-nowrap">
              OmniDownloader
            </span>
          </button>

          <nav
            aria-label="Navigation du site"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
          >
            <a
              href="#capacites"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Capacités
            </a>
            <a
              href="#logiciel"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Logiciel Bureau
            </a>
            <button
              type="button"
              onClick={() => onEnterApp('tutorials')}
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Tutoriels
            </button>
            <a
              href="#contact"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors whitespace-nowrap shadow-lg shadow-blue-600/20"
            >
              <span>
                Ouvrir l’App
                {activeDownloadsCount > 0 ? ` (${activeDownloadsCount})` : ''}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="text-xs font-mono text-blue-400 tracking-wide">
                Moteur Express prêt · 125 000 To/s max · Vérification SHA-256
              </div>

              <h1 className="text-[clamp(2.25rem,4vw,3.75rem)] font-bold tracking-tight leading-[1.08] text-white [text-wrap:balance]">
                Site, Application Web et Logiciel Bureau réunis.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Téléchargez, reprenez et vérifiez vos fichiers à pleine capacité sur le
                web en mode installable PWA ou directement sur Windows, macOS et Linux
                sans aucune perte d’octet.
              </p>

              <form
                onSubmit={handleQuickLaunch}
                className="flex flex-col sm:flex-row gap-2.5 bg-[#131b2e] border border-[#222b42] rounded-2xl p-2"
              >
                <input
                  type="text"
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="Collez une URL (GitHub, Dropbox, Drive, HTTPS)..."
                  aria-label="URL rapide à télécharger"
                  className="flex-1 bg-transparent px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" />
                  <span>{quickUrl.trim() ? 'Lancer dans l’App' : 'Ouvrir l’App Web'}</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#logiciel"
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#131b2e] border border-[#222b42] hover:border-blue-500/40 text-sm font-semibold text-slate-100 transition-colors"
                >
                  <Laptop className="w-4 h-4 text-blue-400" />
                  <span>Télécharger le Logiciel</span>
                </a>

                <PWAInstallButton
                  alwaysVisible
                  label="Installer l’App (PWA)"
                  onOpenSoftware={() => onEnterApp('software')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#131b2e] border border-[#222b42] hover:border-blue-500/40 text-sm font-semibold text-slate-100 transition-colors"
                />

                <button
                  type="button"
                  onClick={() => onEnterApp('tutorials')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-emerald-400" />
                  <span>Tutoriels & Tests</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-[#222b42] bg-[#131b2e] shadow-2xl">
                {heroImgError ? (
                  <div className="aspect-video bg-[#060e20] flex flex-col items-center justify-center p-8 text-center space-y-2">
                    <Globe className="w-10 h-10 text-blue-400" />
                    <div className="text-sm font-semibold text-white">
                      OmniDownloader · Console & Moteur Express
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      125 000 To/s max · Streaming HTTP Range · SHA-256
                    </div>
                  </div>
                ) : (
                  <img
                    src={SITE_ASSETS.heroImage}
                    alt="Architecture réseau et moteur haute vélocité OmniDownloader"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full aspect-video object-cover"
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 text-center bg-[#131b2e] border border-[#192237] rounded-2xl p-4">
                <div>
                  <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-white">
                    125 000 To/s
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Plafond moteur max</div>
                </div>
                <div className="border-x border-[#192237]">
                  <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-emerald-400">
                    100 % SHA-256
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Contrôle disque réel</div>
                </div>
                <div>
                  <div className="text-base sm:text-xl font-bold font-mono tabular-nums text-blue-400">
                    3 Piliers
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Site · PWA · Bureau</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section
          id="capacites"
          className="border-t border-[#192237] bg-[#060e20]/60 py-16 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-mono text-blue-400">
                Architecture de transfert unifiée
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Conçu pour les flux volumineux et la fiabilité absolue
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 space-y-3">
                <div className="font-mono text-xs font-semibold text-blue-400">01.</div>
                <h3 className="text-xl font-bold text-white">
                  Moteur Express temps réel & téléchargement par lots
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Chaque URL déclenche un flux HTTP/HTTPS réel diffusé via Server-Sent
                  Events. Collez jusqu’à 20 liens d’un coup, glissez-déposez un fichier
                  texte ou utilisez Ctrl+V depuis n’importe quel écran de l’application.
                </p>
              </div>

              <div className="md:col-span-5 bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 space-y-3">
                <div className="font-mono text-xs font-semibold text-emerald-400">02.</div>
                <h3 className="text-xl font-bold text-white">
                  Réécriture intelligente des liens
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Ajout automatique de HTTPS, conversion directe des pages GitHub,
                  Dropbox, Google Drive et HuggingFace vers le flux binaire brut.
                </p>
              </div>

              <div className="md:col-span-5 bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 space-y-3">
                <div className="font-mono text-xs font-semibold text-amber-400">03.</div>
                <h3 className="text-xl font-bold text-white">
                  Reprise HTTP Range & protection SSRF
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Pause et reprise au dernier octet via fichiers .part, plafonnement de
                  débit dynamique et filtrage DNS contre les adresses locales non
                  autorisées.
                </p>
              </div>

              <div className="md:col-span-7 bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="font-mono text-xs font-semibold text-purple-400">04.</div>
                  <h3 className="text-xl font-bold text-white">
                    Application Web PWA + Logiciel Bureau multiplateforme
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    Installez la console web sur votre appareil mobile ou poste de travail
                    avec mise en cache hors-ligne, ou téléchargez le logiciel autonome
                    pour Windows, macOS et Linux.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onEnterApp('dashboard')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-400 hover:text-blue-300"
                  >
                    <span>Accéder au Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterApp('tutorials')}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    <span>Lancer l’audit interactif</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Desktop Software & PWA Section */}
        <section id="logiciel" className="py-16 lg:py-24 max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-[#222b42] bg-[#131b2e]">
                {desktopImgError ? (
                  <div className="aspect-video bg-[#060e20] flex flex-col items-center justify-center p-8 text-center space-y-2">
                    <HardDrive className="w-9 h-9 text-blue-400" />
                    <div className="text-sm font-semibold text-white">
                      OmniDownloader Desktop v2.4
                    </div>
                  </div>
                ) : (
                  <img
                    src={SITE_ASSETS.desktopImage}
                    alt="Interface du logiciel bureau OmniDownloader"
                    referrerPolicy="no-referrer"
                    onError={() => setDesktopImgError(true)}
                    className="w-full aspect-video object-cover"
                  />
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                <span>Version 2.4.0 · Node.js 18+</span>
                <button
                  type="button"
                  onClick={() => onEnterApp('software')}
                  className="text-blue-400 hover:text-blue-300 font-medium"
                >
                  Empreintes SHA-256 & guide CLI →
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-mono text-blue-400">
                  Logiciel Bureau Téléchargeable
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                  Installez OmniDownloader sur votre système
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Chaque archive est générée en direct avec le moteur autonome, un
                  lanceur natif et son empreinte SHA-256 vérifiable. Double-cliquez pour
                  ouvrir l’interface locale sur le port 4100 ou pilotez en ligne de
                  commande.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {packages.map((pkg) => (
                  <button
                    key={pkg.platform}
                    type="button"
                    onClick={() => handleDownloadDesktop(pkg)}
                    className="text-left bg-[#131b2e] border border-[#192237] hover:border-blue-500/50 rounded-2xl p-4 space-y-2 transition-colors group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-white">
                        {PLATFORM_NAMES[pkg.platform]}
                      </span>
                      <Download className="w-4 h-4 text-blue-400 group-hover:translate-y-0.5 transition-transform" />
                    </div>
                    <div className="text-xs text-slate-400 truncate">{pkg.launcherName}</div>
                    <div className="text-xs font-mono tabular-nums text-slate-300">
                      {formatBytesFr(pkg.sizeBytes)} · .zip
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Contact & Deployment Form */}
        <section
          id="contact"
          className="border-t border-[#192237] bg-[#060e20]/60 py-16 lg:py-24"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-mono text-blue-400">
                Support & Déploiement Équipe
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                Besoin d’un déploiement dédié ou d’assistance ?
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Transmettez votre demande directement au serveur OmniDownloader. Chaque
                message est validé côté serveur et journalisé dans le centre d’alertes
                de l’application.
              </p>

              <ul className="space-y-2.5 text-sm text-slate-300 pt-2">
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Politique de confinement disque & anti-SSRF intégrée</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>Compatible réseau local, poste individuel et PWA hors-ligne</span>
                </li>
              </ul>
            </div>

            <form
              onSubmit={handleContactSubmit}
              className="lg:col-span-7 bg-[#131b2e] border border-[#192237] rounded-2xl p-6 sm:p-8 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Nom complet</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Claire Bernard"
                    className="w-full min-h-[42px] bg-[#0b1326] border border-[#222b42] rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">E-mail</span>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="claire@exemple.fr"
                    className="w-full min-h-[42px] bg-[#0b1326] border border-[#222b42] rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">
                    Organisation (optionnel)
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={contactOrg}
                    onChange={(e) => setContactOrg(e.target.value)}
                    placeholder="Studio / Équipe IT"
                    className="w-full min-h-[42px] bg-[#0b1326] border border-[#222b42] rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Édition</span>
                  <select
                    value={contactPlan}
                    onChange={(e) =>
                      setContactPlan(
                        e.target.value as 'particulier' | 'equipe' | 'entreprise'
                      )
                    }
                    className="w-full min-h-[42px] bg-[#0b1326] border border-[#222b42] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="particulier">Particulier (PWA + Bureau)</option>
                    <option value="equipe">Équipe (Serveur Express partagé)</option>
                    <option value="entreprise">Entreprise (Déploiement sur mesure)</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Message</span>
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="Décrivez votre besoin de transfert ou d’intégration..."
                  className="w-full bg-[#0b1326] border border-[#222b42] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </label>

              {contactError && (
                <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
                  {contactError}
                </div>
              )}

              {contactReference && (
                <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span>
                    Demande enregistrée avec succès. Référence :{' '}
                    <strong className="font-mono">{contactReference}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterApp('alerts')}
                    className="underline font-semibold shrink-0"
                  >
                    Voir dans l’App
                  </button>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submittingContact}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-semibold text-white transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>{submittingContact ? 'Envoi en cours...' : 'Envoyer la demande'}</span>
                </button>
              </div>
            </form>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#192237] bg-[#060e20] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-200">OmniDownloader</span>
            <span>·</span>
            <span>Site, Application PWA & Logiciel Bureau v2.4</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="hover:text-white transition-colors"
            >
              Console Web
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('software')}
              className="hover:text-white transition-colors"
            >
              Logiciel Bureau
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('tutorials')}
              className="hover:text-white transition-colors"
            >
              Tutoriels
            </button>
            <button
              type="button"
              onClick={() => onEnterApp('settings')}
              className="hover:text-white transition-colors"
            >
              Paramètres
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
