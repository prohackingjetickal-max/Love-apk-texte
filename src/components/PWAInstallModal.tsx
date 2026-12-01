import React, {useEffect, useState} from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Download,
  LogOut,
  Music,
  Play,
  Share2,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {
  RINGTONE_OPTIONS,
  getSelectedCallRingtone,
  getSelectedMessageRingtone,
  playRingtone,
  requestNotificationPermission,
  setSelectedCallRingtone,
  setSelectedMessageRingtone,
} from '../utils/feedback';
import type {RingtoneId} from '../types';

interface PWAInstallModalProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  onClose,
  userEmail,
  onSignOut,
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [callTone, setCallTone] = useState<RingtoneId>(() => getSelectedCallRingtone());
  const [msgTone, setMsgTone] = useState<RingtoneId>(() => getSelectedMessageRingtone());
  const [notifStatus, setNotifStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [apkAvailable, setApkAvailable] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/lovelink.apk', {method: 'HEAD'})
      .then((res) => {
        if (cancelled) return;
        const ct = res.headers.get('content-type') || '';
        setApkAvailable(res.ok && !ct.includes('text/html'));
      })
      .catch(() => {
        if (!cancelled) setApkAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleSelectCallTone = (id: RingtoneId) => {
    setCallTone(id);
    setSelectedCallRingtone(id);
    playRingtone(id, 1.2);
  };

  const handleSelectMsgTone = (id: RingtoneId) => {
    setMsgTone(id);
    setSelectedMessageRingtone(id);
    playRingtone(id, 1.0);
  };

  const handleEnableNotifs = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const handleShareAppLink = async () => {
    if (!shareUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'LoveLink — Application Couple',
          text: 'Installe LoveLink sur ton téléphone pour nos messages, appels, sonneries et jeux à deux.',
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported; fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1719]/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-[#FAF8F6] border border-[#E6DCD8] rounded-t-3xl sm:rounded-2xl p-6 sm:p-8 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="install-modal-title" className="text-2xl font-semibold text-[#1C1719]">
              Paramètres, Sonneries &amp; Partage
            </h2>
            <p className="text-sm text-[#5E5256] mt-1">
              Sonneries, partage sur appareils externes et installation mobile.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[#E6DCD8] bg-white text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Partage sur appareils externes */}
          <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <Share2 className="w-5 h-5 text-[#9E1F3E] shrink-0" />
              <h3 className="text-base font-semibold text-[#1C1719]">
                Partager sur d’autres appareils
              </h3>
            </div>
            <p className="text-xs text-[#5E5256] leading-relaxed">
              Envoie le lien d’installation direct (Android &amp; iOS sans store) ou partage le fichier APK une fois compilé :
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleShareAppLink()}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white px-4 py-2 text-xs font-semibold hover:bg-[#841833] cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? 'Lien copié !' : 'Partager le lien d’installation'}</span>
              </button>

              {apkAvailable && (
                <a
                  href="/lovelink.apk"
                  download="LoveLink.apk"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#9E1F3E] bg-[#FAF8F6] text-[#9E1F3E] px-4 py-2 text-xs font-semibold hover:bg-[#F5EFEA]"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger APK</span>
                </a>
              )}

              {!apkAvailable && shareUrl && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(shareUrl).then(() => {
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2200);
                    });
                  }}
                  aria-label="Copier l'adresse de l'application"
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] text-[#1C1719] px-3.5 py-2 text-xs font-medium hover:bg-[#F5EFEA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#9E1F3E]" />
                  <span>Copier URL</span>
                </button>
              )}
            </div>
          </div>

          {/* Sonneries & Alertes hors app */}
          <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Music className="w-5 h-5 text-[#9E1F3E] shrink-0" />
                <h3 className="text-base font-semibold text-[#1C1719]">
                  Sonneries &amp; Alertes
                </h3>
              </div>

              {notifStatus !== 'granted' && notifStatus !== 'unsupported' ? (
                <button
                  type="button"
                  onClick={() => void handleEnableNotifs()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#9E1F3E] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#841833] cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Activer alertes hors app</span>
                </button>
              ) : notifStatus === 'granted' ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                  <BellRing className="w-3.5 h-3.5" />
                  Alertes actives
                </span>
              ) : null}
            </div>

            <p className="text-xs text-[#5E5256] leading-relaxed">
              Chaque vibration reçue fait aussi sonner ton appareil. Choisis et écoute tes sonneries préférées :
            </p>

            <div>
              <p className="text-xs font-semibold text-[#1C1719] mb-2">
                Sonnerie d’appel &amp; vibration câlin
              </p>
              <div className="space-y-1.5">
                {RINGTONE_OPTIONS.map((opt) => {
                  const selected = callTone === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                        selected
                          ? 'bg-[#9E1F3E]/8 border-[#9E1F3E]'
                          : 'bg-[#FAF8F6] border-[#E6DCD8]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCallTone(opt.id)}
                        className="flex-1 text-left cursor-pointer min-w-0"
                      >
                        <p className="text-xs font-semibold text-[#1C1719]">{opt.label}</p>
                        <p className="text-[11px] text-[#5E5256] truncate">{opt.description}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => playRingtone(opt.id, 1.2)}
                        aria-label={`Écouter ${opt.label}`}
                        className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-[#E6DCD8] bg-white text-[#9E1F3E] hover:bg-[#F5EFEA] cursor-pointer shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#1C1719] mb-2">
                Son d’alerte nouveau message
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {RINGTONE_OPTIONS.map((opt) => {
                  const selected = msgTone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectMsgTone(opt.id)}
                      className={`min-h-[40px] rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#9E1F3E] text-white border-[#9E1F3E]'
                          : 'bg-[#FAF8F6] text-[#1C1719] border-[#E6DCD8] hover:border-[#9E1F3E]/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <Smartphone className="w-5 h-5 text-[#9E1F3E] shrink-0" />
              <h3 className="text-base font-semibold text-[#1C1719]">
                Installation directe Android &amp; iOS (PWA)
              </h3>
            </div>

            {isInstalled ? (
              <div className="flex items-center gap-2 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>LoveLink est déjà installé sur votre appareil.</span>
              </div>
            ) : isInstallable ? (
              <div className="space-y-3">
                <p className="text-sm text-[#5E5256]">
                  Votre navigateur est prêt pour installer l’application directement sur l’écran d’accueil sans passer par un store.
                </p>
                <button
                  type="button"
                  onClick={() => void install()}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 py-3 hover:bg-[#841833] transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Installer l’application maintenant
                </button>
              </div>
            ) : isIOS ? (
              <ol className="text-sm text-[#5E5256] space-y-1.5 list-decimal list-inside">
                <li>Appuyez sur le bouton <strong>Partager</strong> dans la barre Safari.</li>
                <li>Sélectionnez <strong>Sur l’écran d’accueil</strong> puis validez.</li>
              </ol>
            ) : (
              <p className="text-sm text-[#5E5256] leading-relaxed">
                Sur Android (Chrome), ouvrez le menu <strong className="text-[#1C1719]">⋮</strong> puis choisissez <strong className="text-[#1C1719]">Installer l’application</strong> ou <strong className="text-[#1C1719]">Ajouter à l’écran d’accueil</strong>.
              </p>
            )}
          </div>

          <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-2">
              <Terminal className="w-5 h-5 text-[#9E1F3E] shrink-0" />
              <h3 className="text-base font-semibold text-[#1C1719]">
                Générer le fichier .APK partageable
              </h3>
            </div>
            <p className="text-sm text-[#5E5256] leading-relaxed mb-3">
              Sans Android Studio sur votre PC, poussez le projet sur GitHub : le workflow inclus (<code className="font-mono text-xs bg-[#F5EFEA] px-1.5 py-0.5 rounded">.github/workflows/build-apk.yml</code>) compile automatiquement <code className="font-mono text-xs bg-[#F5EFEA] px-1.5 py-0.5 rounded">lovelink.apk</code>. En local avec JDK 17 + Android SDK :
            </p>
            <pre className="text-xs font-mono bg-[#1C1719] text-[#FAF8F6] rounded-xl p-3.5 overflow-x-auto leading-relaxed">
{`bash public/android-apk-kit/build-apk.sh`}
            </pre>
            <div className="mt-3 flex items-center justify-between text-xs text-[#5E5256]">
              <span>Sortie : public/lovelink.apk</span>
              <a
                href="/android-apk-kit/README-APK.md"
                download="README-APK.md"
                className="font-medium text-[#9E1F3E] hover:underline whitespace-nowrap shrink-0"
              >
                Télécharger le guide
              </a>
            </div>
          </div>

          {onSignOut && (
            <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-[#6E6065]">Compte connecté</p>
                <p className="text-sm font-medium text-[#1C1719] truncate">
                  {userEmail || 'Membre LoveLink'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignOut();
                }}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 py-2 text-xs font-medium text-[#1C1719] hover:bg-[#F5EFEA] shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#9E1F3E]" />
                <span>Déconnexion</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
