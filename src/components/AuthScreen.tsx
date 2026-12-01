import React, {useState} from 'react';
import {Heart, ArrowRight, Smartphone} from 'lucide-react';
import {signInWithPopup} from 'firebase/auth';
import {auth, googleProvider} from '../firebase';

interface AuthScreenProps {
  onOpenInstall: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({onOpenInstall}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connexion interrompue.';
      if (msg.includes('popup-closed-by-user')) {
        setError('La fenêtre de connexion a été fermée avant la validation.');
      } else {
        setError('Impossible de finaliser la connexion Google. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1C1719] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-[#E6DCD8]">
        <span className="font-editorial text-2xl font-semibold tracking-tight text-[#1C1719] whitespace-nowrap shrink-0">
          LoveLink
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5E5256]">
          <a href="#modules" className="hover:text-[#1C1719] transition-colors whitespace-nowrap shrink-0">
            Les 4 modules
          </a>
          <a href="#connexion" className="hover:text-[#1C1719] transition-colors whitespace-nowrap shrink-0">
            Appariement
          </a>
        </nav>
        <button
          type="button"
          onClick={onOpenInstall}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#E6DCD8] bg-white px-4 py-2 text-sm font-medium text-[#1C1719] hover:bg-[#F5EFEA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4 text-[#9E1F3E]" />
          Installer sur mobile
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-[#9E1F3E] mb-3">
              Espace privé pour couples à distance · Temps réel
            </p>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#1C1719] leading-[1.1] mb-5">
              Rapprochez vos journées, un instant à la fois.
            </h1>
            <p className="text-base text-[#5E5256] leading-relaxed mb-8 max-w-xl">
              Reliez vos deux téléphones grâce à un code unique à 6 caractères. Partagez votre humeur en direct, jouez au quiz complice, avancez sur le plateau des dés amoureux et envoyez des câlins qui font vibrer son écran.
            </p>

            <div id="connexion" className="bg-white border border-[#E6DCD8] rounded-2xl p-6 max-w-md shadow-sm">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl bg-[#9E1F3E] text-white text-sm font-semibold px-6 py-3 hover:bg-[#841833] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Heart className="w-4 h-4 fill-current" />
                <span>{loading ? 'Connexion en cours...' : 'Continuer avec Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {error && (
                <p className="mt-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
              <p className="mt-3 text-xs text-[#6E6065]">
                Compte Google requis pour sécuriser votre espace de couple et synchroniser vos parties instantanément.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="w-full rounded-3xl overflow-hidden border border-[#E6DCD8] bg-[#F5EFEA] min-h-[300px] lg:min-h-[440px]">
              {!imgError ? (
                <img
                  src="/src/assets/images/lovelink_hero_couple_table_1795008712413.jpg"
                  alt="Table matinale avec deux tasses en céramique, lettres d'amour manuscrites et dé en laiton"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F5EFEA] to-[#EADFD8]">
                  <Heart className="w-12 h-12 text-[#9E1F3E] mb-3" />
                  <p className="font-editorial text-xl text-[#1C1719]">LoveLink</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <section id="modules" className="mt-16 pt-12 border-t border-[#E6DCD8]">
          <h2 className="text-2xl font-semibold text-[#1C1719] mb-6">
            Quatre rituels pensés pour le jeu à distance
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: '01',
                title: 'Tu me connais par cœur ?',
                desc: 'Questions intimes ou drôles avec révélation simultanée des réponses et score complice.',
              },
              {
                num: '02',
                title: 'Plateau des Dés Amoureux',
                desc: 'Parcours de 30 cases à tour de rôle entre gages doux, défis romantiques et cases bonus.',
              },
              {
                num: '03',
                title: 'Les Défis Secrets',
                desc: 'Envoyez des actions ou vérités pimentées à révéler et valider par texte ou photo.',
              },
              {
                num: '04',
                title: 'La Boîte à Câlins',
                desc: 'Un clic déclenche une animation de cœur, un son doux et une vibration sur son téléphone.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className="bg-white border border-[#E6DCD8] rounded-2xl p-6 flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono text-xs text-[#9E1F3E] font-semibold">
                    Module {item.num}
                  </span>
                  <h3 className="text-lg font-semibold text-[#1C1719] mt-2 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#5E5256] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
