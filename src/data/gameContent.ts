import type {HugKind, MoodKey, TileType} from '../types';

export interface MoodOption {
  key: MoodKey;
  label: string;
  shortDesc: string;
  accentBg: string;
  accentText: string;
}

export const MOOD_OPTIONS: MoodOption[] = [
  {
    key: 'amoureux',
    label: 'Amoureux',
    shortDesc: 'La tête pleine de toi',
    accentBg: 'bg-[#9E1F3E]/10',
    accentText: 'text-[#9E1F3E]',
  },
  {
    key: 'calin',
    label: 'Besoin de câlins',
    shortDesc: 'Envie de ta chaleur tout près',
    accentBg: 'bg-rose-500/10',
    accentText: 'text-rose-700',
  },
  {
    key: 'joyeux',
    label: 'Rayonnant',
    shortDesc: 'De très bonne humeur aujourd’hui',
    accentBg: 'bg-amber-500/10',
    accentText: 'text-amber-800',
  },
  {
    key: 'taquin',
    label: 'Taquin',
    shortDesc: 'Prêt pour un défi ou une blague',
    accentBg: 'bg-orange-500/10',
    accentText: 'text-orange-800',
  },
  {
    key: 'nostalgique',
    label: 'Nostalgique',
    shortDesc: 'Tu me manques un peu plus ce soir',
    accentBg: 'bg-stone-500/10',
    accentText: 'text-stone-700',
  },
  {
    key: 'fatigue',
    label: 'Fatigué',
    shortDesc: 'Journée longue, besoin de douceur',
    accentBg: 'bg-slate-500/10',
    accentText: 'text-slate-700',
  },
];

export interface QuizQuestionTemplate {
  id: string;
  category: string;
  subjectRole: 'user1' | 'user2' | 'couple';
  questionText: string;
  options: string[];
}

export const QUIZ_QUESTIONS: QuizQuestionTemplate[] = [
  {
    id: 'q_plat_prefere',
    category: 'Goûts & Plaisirs',
    subjectRole: 'couple',
    questionText: 'Pour notre prochain dîner en amoureux, quel plat remporte tous les suffrages ?',
    options: ['Pâtes fraîches à la truffe', 'Sushis & soirée cinéma', 'Cuisine maison aux chandelles', 'Tapas et vin en terrasse'],
  },
  {
    id: 'q_plus_grand_reve',
    category: 'Avenir',
    subjectRole: 'couple',
    questionText: 'Quel est notre plus grand rêve à réaliser ensemble dans les 5 prochaines années ?',
    options: ['Un grand voyage autour du monde', 'Aménager notre nid douillet', 'Lancer un projet à deux', 'Vivre au soleil près de la mer'],
  },
  {
    id: 'q_destination_ideale',
    category: 'Évasion',
    subjectRole: 'couple',
    questionText: 'Si nous partions dès ce week-end sans regarder le budget, où irions-nous ?',
    options: ['Une villa en Toscane', 'Un chalet isolé à la montagne', 'Un riad secret à Marrakech', 'Un week-end romantique à Rome'],
  },
  {
    id: 'q_premier_regard',
    category: 'Souvenirs',
    subjectRole: 'couple',
    questionText: 'Qu’est-ce qui a créé l’étincelle lors de notre toute première rencontre ?',
    options: ['Le regard et le sourire', 'La fluidité de la conversation', 'Un fou rire inattendu', 'Une sensation d’évidence immédiate'],
  },
  {
    id: 'q_matin_parfait',
    category: 'Quotidien',
    subjectRole: 'couple',
    questionText: 'À quoi ressemble un dimanche matin parfait tous les deux ?',
    options: ['Café au lit et croissants chauds', 'Grasse matinée interminable', 'Balade matinale main dans la main', 'Câlins lents sans regarder l’heure'],
  },
  {
    id: 'q_langage_amour',
    category: 'Tendresse',
    subjectRole: 'couple',
    questionText: 'Quel geste te fait te sentir le plus aimé(e) malgré la distance ?',
    options: ['Un message surprise au réveil', 'Un long appel vocal le soir', 'Recevoir une petite attention par la poste', 'Des mots doux écrits avec le cœur'],
  },
  {
    id: 'q_soiree_ideale',
    category: 'Complicité',
    subjectRole: 'couple',
    questionText: 'Ce soir à distance, quelle activité préférerais-tu qu’on partage ?',
    options: ['Regarder un film synchronisé', 'Jouer à un jeu en duo', 'Discuter tard sous la couette', 'Se préparer le même plat en vidéo'],
  },
  {
    id: 'q_qualite_preferee',
    category: 'Nous deux',
    subjectRole: 'couple',
    questionText: 'Quelle est la plus belle force de notre couple aujourd’hui ?',
    options: ['Notre confiance absolue', 'Notre humour complice', 'Notre patience malgré les kilomètres', 'La tendresse dans nos échanges'],
  },
  {
    id: 'q_musique_nous',
    category: 'Ambiance',
    subjectRole: 'couple',
    questionText: 'Quelle ambiance musicale décrit le mieux notre histoire ?',
    options: ['Jazz doux et feutré', 'Pop solaire et dansante', 'R&B sensuel de fin de soirée', 'Chanson française acoustique'],
  },
  {
    id: 'q_cadeau_coeur',
    category: 'Attentions',
    subjectRole: 'couple',
    questionText: 'Quel cadeau symbolique te touche le plus ?',
    options: ['Une lettre manuscrite parfumée', 'Un album photo de nos souvenirs', 'Un bijou gravé d’une date', 'Un billet d’avion ou de train pour bientôt'],
  },
  {
    id: 'q_moment_manque',
    category: 'Distance',
    subjectRole: 'couple',
    questionText: 'À quel moment de la journée penses-tu le plus fort à l’autre ?',
    options: ['Au réveil avant de se lever', 'Pendant la pause déjeuner', 'Dans les transports ou en marchant', 'Juste avant de fermer les yeux'],
  },
  {
    id: 'q_retrouvailles',
    category: 'Retrouvailles',
    subjectRole: 'couple',
    questionText: 'Lors de nos prochaines retrouvailles, quelle sera la toute première chose qu’on fera ?',
    options: ['Un câlin de trois minutes sans parler', 'Un baiser passionné dès le quai', 'S’effondrer de rire dans les bras l’un de l’autre', 'Courir s’enfermer chez nous au calme'],
  },
];

export interface BoardTile {
  index: number;
  title: string;
  type: TileType;
  prompt: string;
  bonusSteps?: number;
}

export const BOARD_TILES: BoardTile[] = [
  {index: 0, title: 'Départ', type: 'depart', prompt: 'Lancez le dé à tour de rôle pour démarrer votre voyage à deux.'},
  {index: 1, title: 'Premier Mot', type: 'question', prompt: 'Dis à ton partenaire ce que tu as pensé la toute première fois que tu l’as vu(e).'},
  {index: 2, title: 'Douceur vocale', type: 'defi', prompt: 'Envoie immédiatement une note vocale de 15 secondes pour lui dire pourquoi il/elle te manque.'},
  {index: 3, title: 'Gage tendre', type: 'gage', prompt: 'Écris un compliment sincère de trois lignes que ton partenaire n’a jamais lu.'},
  {index: 4, title: 'Vent favorable', type: 'bonus', prompt: 'L’amour donne des ailes ! Avance automatiquement de +2 cases.', bonusSteps: 2},
  {index: 5, title: 'Souvenir d’or', type: 'question', prompt: 'Quel est le fou rire le plus mémorable que nous ayons partagé ensemble ?'},
  {index: 6, title: 'Portrait', type: 'defi', prompt: 'Prends un selfie avec ton plus beau sourire ou une grimace complice et décris-le.'},
  {index: 7, title: 'Promesse', type: 'gage', prompt: 'Fais une promesse concrète pour nos prochaines retrouvailles.'},
  {index: 8, title: 'Cinéma secret', type: 'question', prompt: 'Si notre histoire était un film, quel en serait le titre et la scène culte ?'},
  {index: 9, title: 'Câlin express', type: 'defi', prompt: 'Ouvre la Boîte à Câlins et envoie trois attentions d’affilée.'},
  {index: 10, title: 'Élan du cœur', type: 'bonus', prompt: 'Un baiser traversant les kilomètres ! Avance de +2 cases.', bonusSteps: 2},
  {index: 11, title: 'Petit défaut', type: 'question', prompt: 'Quelle petite habitude mignonne ou drôle de ton partenaire te fait toujours sourire ?'},
  {index: 12, title: 'Sérénade', type: 'gage', prompt: 'Partage le titre d’une chanson qui te fait penser à nous et explique pourquoi.'},
  {index: 13, title: 'Rendez-vous', type: 'defi', prompt: 'Propose dès maintenant une idée précise de rendez-vous pour ce week-end (même à distance).'},
  {index: 14, title: 'Jardin secret', type: 'question', prompt: 'Quelle est la chose que tu as le plus hâte de découvrir ou de vivre avec moi cette année ?'},
  {index: 15, title: 'Mi-parcours', type: 'bonus', prompt: 'À mi-chemin ! Offrez-vous mutuellement un mot doux et avance de +1 case.', bonusSteps: 1},
  {index: 16, title: 'Regard', type: 'gage', prompt: 'Décris en détail ce que tu préfères physiquement chez ton partenaire.'},
  {index: 17, title: 'Poème minute', type: 'defi', prompt: 'Invente un mini-poème de quatre vers incluant le prénom de ton partenaire.'},
  {index: 18, title: 'Confiance', type: 'question', prompt: 'Dans quel moment as-tu ressenti que tu pouvais tout me confier sans crainte ?'},
  {index: 19, title: 'Imitation', type: 'gage', prompt: 'Imite une expression que ton partenaire utilise souvent par message ou à l’oral.'},
  {index: 20, title: 'Étoile filante', type: 'bonus', prompt: 'Fais un vœu pour notre couple ! Avance de +2 cases.', bonusSteps: 2},
  {index: 21, title: 'Détail magique', type: 'question', prompt: 'Quel petit détail du quotidien te rappelle soudainement ton partenaire ?'},
  {index: 22, title: 'Gage pimenté', type: 'defi', prompt: 'Envoie un Défi Secret pimenté dans le module Action ou Vérité.'},
  {index: 23, title: 'Gratitude', type: 'question', prompt: 'Cite trois raisons pour lesquelles tu es reconnaissant(e) de m’avoir dans ta vie.'},
  {index: 24, title: 'Mots d’amour', type: 'gage', prompt: 'Dis « Je t’aime » en inventant une façon originale ou dans une autre langue.'},
  {index: 25, title: 'Souffle chaud', type: 'defi', prompt: 'Raconte en trois phrases le scénario de notre prochaine soirée idéale.'},
  {index: 26, title: 'Talisman', type: 'bonus', prompt: 'Votre complicité rayonne ! Avance de +1 case.', bonusSteps: 1},
  {index: 27, title: 'Sans filtre', type: 'question', prompt: 'Qu’est-ce qui te manque le plus quand on s’endort loin l’un de l’autre ?'},
  {index: 28, title: 'Dernier gage', type: 'gage', prompt: 'Accorde un vœu gratuit à ton partenaire (valable dès vos retrouvailles).'},
  {index: 29, title: 'Aux portes', type: 'defi', prompt: 'Fais une déclaration de 30 secondes sans bafouiller ni rire !'},
  {index: 30, title: 'Couronne d’Amour', type: 'arrivee', prompt: 'Victoire partagée ! Le gagnant choisit la récompense romantique du soir.'},
];

export interface ChallengeTemplate {
  type: 'action' | 'verite';
  intensity: 'doux' | 'pimente' | 'profond';
  prompt: string;
}

export const SECRET_CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    type: 'action',
    intensity: 'doux',
    prompt: 'Prends en photo l’endroit où tu te trouves en ce moment et écris un mot doux caché dans le décor.',
  },
  {
    type: 'action',
    intensity: 'pimente',
    prompt: 'Envoie une photo de ton look du jour avec un regard réservé uniquement à moi.',
  },
  {
    type: 'action',
    intensity: 'doux',
    prompt: 'Écris « Je pense à toi » sur un post-it ou une feuille, pose-le près de ta tasse et envoie la photo.',
  },
  {
    type: 'action',
    intensity: 'pimente',
    prompt: 'Décris en un paragraphe ce que tu aimerais que je te fasse si j’apparaissais devant ta porte ce soir.',
  },
  {
    type: 'verite',
    intensity: 'profond',
    prompt: 'À quel moment précis as-tu réalisé que tu étais vraiment amoureux(se) de moi ?',
  },
  {
    type: 'verite',
    intensity: 'pimente',
    prompt: 'Quel est le fantasme ou le rendez-vous secret que tu n’as pas encore osé me proposer ?',
  },
  {
    type: 'verite',
    intensity: 'doux',
    prompt: 'Quelle photo de nous deux regardes-tu le plus souvent quand je te manque ?',
  },
  {
    type: 'verite',
    intensity: 'profond',
    prompt: 'Qu’est-ce qui t’apaise instantanément lorsque nous traversons une période de distance difficile ?',
  },
];

export const HUG_KINDS: {
  kind: HugKind;
  label: string;
  subtitle: string;
  defaultMsg: string;
}[] = [
  {
    kind: 'calin',
    label: 'Envoyer un câlin',
    subtitle: 'Étreinte chaleureuse + vibration cœur',
    defaultMsg: 'Je te serre très fort contre moi à travers l’écran.',
  },
  {
    kind: 'bisou',
    label: 'Bisou magique',
    subtitle: 'Doux baiser sur la joue ou les lèvres',
    defaultMsg: 'Un doux baiser volé pour illuminer ta journée.',
  },
  {
    kind: 'battement',
    label: 'Battement de cœur',
    subtitle: 'Double pulsation rythmée',
    defaultMsg: 'Mon cœur bat plus vite dès que je pense à toi.',
  },
  {
    kind: 'pensee',
    label: 'Douce pensée',
    subtitle: 'Signe discret en pleine journée',
    defaultMsg: 'Juste un petit signe pour te dire que tu es dans mes pensées.',
  },
];
