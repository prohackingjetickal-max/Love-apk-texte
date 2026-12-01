import React, {useEffect, useState} from 'react';
import {CheckCircle2, Clock, Plus, RefreshCw, Sparkles} from 'lucide-react';
import {doc, onSnapshot, serverTimestamp, setDoc, updateDoc} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {QUIZ_QUESTIONS} from '../data/gameContent';
import {playRomanticChime, triggerTapVibration} from '../utils/feedback';
import {LIMITS, type CoupleRoom, type QuizState} from '../types';

interface QuizModuleProps {
  couple: CoupleRoom;
  currentUid: string;
}

export const QuizModule: React.FC<QuizModuleProps> = ({couple, currentUid}) => {
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customQuestion, setCustomQuestion] = useState('');
  const [customOptions, setCustomOptions] = useState(['', '', '', '']);

  const myRole: 'user1' | 'user2' = currentUid === couple.user1Id ? 'user1' : 'user2';
  const quizPath = `couples/${couple.id}/quizState/current`;

  useEffect(() => {
    const ref = doc(db, 'couples', couple.id, 'quizState', 'current');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setQuiz(snap.data() as QuizState);
        } else {
          setQuiz(null);
        }
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, quizPath);
      },
    );
    return () => unsub();
  }, [couple.id, quizPath]);

  const startInitialQuiz = async () => {
    const first = QUIZ_QUESTIONS[0];
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'couples', couple.id, 'quizState', 'current'), {
        questionId: first.id,
        questionText: first.questionText,
        category: first.category,
        subjectRole: first.subjectRole,
        options: first.options,
        user1Answer: '',
        user2Answer: '',
        user1Score: 0,
        user2Score: 0,
        roundNumber: 1,
        roundScored: false,
        updatedBy: currentUid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, quizPath);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLockAnswer = async (option: string) => {
    if (!quiz || submitting) return;
    const myCurrentAnswer = myRole === 'user1' ? quiz.user1Answer : quiz.user2Answer;
    if (myCurrentAnswer) return;

    triggerTapVibration();
    setSubmitting(true);

    try {
      const otherAnswer = myRole === 'user1' ? quiz.user2Answer : quiz.user1Answer;
      const bothAnswered = Boolean(otherAnswer);
      const isMatch = bothAnswered && otherAnswer === option;

      let nextUser1Score = quiz.user1Score;
      let nextUser2Score = quiz.user2Score;
      let nextScored = quiz.roundScored;

      if (bothAnswered && !quiz.roundScored) {
        const delta = isMatch ? 10 : 2;
        nextUser1Score += delta;
        nextUser2Score += delta;
        nextScored = true;
        if (isMatch) {
          playRomanticChime('match');
        }
      }

      const payload =
        myRole === 'user1'
          ? {
              user1Answer: option,
              user1Score: nextUser1Score,
              user2Score: nextUser2Score,
              roundScored: nextScored,
              updatedBy: currentUid,
              updatedAt: serverTimestamp(),
            }
          : {
              user2Answer: option,
              user1Score: nextUser1Score,
              user2Score: nextUser2Score,
              roundScored: nextScored,
              updatedBy: currentUid,
              updatedAt: serverTimestamp(),
            };

      await updateDoc(doc(db, 'couples', couple.id, 'quizState', 'current'), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, quizPath);
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextQuestion = async () => {
    if (!quiz || submitting) return;
    setSubmitting(true);
    try {
      const nextIdx = quiz.roundNumber % QUIZ_QUESTIONS.length;
      const nextQ = QUIZ_QUESTIONS[nextIdx];
      await updateDoc(doc(db, 'couples', couple.id, 'quizState', 'current'), {
        questionId: nextQ.id,
        questionText: nextQ.questionText,
        category: nextQ.category,
        subjectRole: nextQ.subjectRole,
        options: nextQ.options,
        user1Answer: '',
        user2Answer: '',
        roundNumber: quiz.roundNumber + 1,
        roundScored: false,
        updatedBy: currentUid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, quizPath);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCustomQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quiz || submitting) return;
    const cleanQ = customQuestion.trim().slice(0, LIMITS.QUIZ_QUESTION_MAX);
    const cleanOpts = customOptions
      .map((o) => o.trim().slice(0, LIMITS.QUIZ_ANSWER_MAX))
      .filter(Boolean);

    if (!cleanQ || cleanOpts.length < 2) return;

    setSubmitting(true);
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'quizState', 'current'), {
        questionId: `custom_${Date.now()}`,
        questionText: cleanQ,
        category: 'Question libre',
        subjectRole: 'couple',
        options: cleanOpts.slice(0, 4),
        user1Answer: '',
        user2Answer: '',
        roundNumber: quiz.roundNumber + 1,
        roundScored: false,
        updatedBy: currentUid,
        updatedAt: serverTimestamp(),
      });
      setCustomQuestion('');
      setCustomOptions(['', '', '', '']);
      setShowCustomForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, quizPath);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center text-sm text-[#5E5256]">
        Chargement du quiz complice...
      </div>
    );
  }

  if (!quiz) {
    return (
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 sm:p-10 text-center max-w-xl mx-auto">
        <h2 className="text-3xl font-semibold text-[#1C1719] mb-3">
          Tu me connais par cœur ?
        </h2>
        <p className="text-sm text-[#5E5256] leading-relaxed mb-6">
          Chacun répond de son côté sans voir le choix de l’autre. Dès que vous avez tous les deux validé, vos réponses se révèlent en simultané !
        </p>
        <button
          type="button"
          disabled={submitting}
          onClick={() => void startInitialQuiz()}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-6 py-3 hover:bg-[#841833] cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Commencer la première manche</span>
        </button>
      </div>
    );
  }

  const myAnswer = myRole === 'user1' ? quiz.user1Answer : quiz.user2Answer;
  const partnerAnswer = myRole === 'user1' ? quiz.user2Answer : quiz.user1Answer;
  const bothAnswered = Boolean(quiz.user1Answer && quiz.user2Answer);
  const isMatched = bothAnswered && quiz.user1Answer === quiz.user2Answer;

  const partnerDisplayName =
    myRole === 'user1'
      ? couple.user2Name || 'Partenaire'
      : couple.user1Name || 'Partenaire';
  const myDisplayName =
    myRole === 'user1' ? couple.user1Name : couple.user2Name || 'Moi';

  return (
    <div className="space-y-6">
      {/* Scoreboard Bar */}
      <div className="bg-white border border-[#E6DCD8] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#6E6065]">
            Manche <span className="font-mono tabular-nums">{quiz.roundNumber}</span> · {quiz.category}
          </p>
          <h2 className="text-2xl font-semibold text-[#1C1719]">
            Tu me connais par cœur ?
          </h2>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-xs text-[#6E6065]">{couple.user1Name}</p>
            <p className="font-mono text-2xl font-semibold text-[#1C1719] tabular-nums">
              {quiz.user1Score} pts
            </p>
          </div>
          <div className="h-8 w-px bg-[#E6DCD8]" />
          <div className="text-right">
            <p className="text-xs text-[#6E6065]">{couple.user2Name || 'Partenaire'}</p>
            <p className="font-mono text-2xl font-semibold text-[#9E1F3E] tabular-nums">
              {quiz.user2Score} pts
            </p>
          </div>
        </div>
      </div>

      {/* Active Question Card */}
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-4 text-xs text-[#5E5256]">
            <span className="inline-flex items-center gap-1.5">
              {myAnswer ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              ) : (
                <Clock className="w-4 h-4 text-[#9E1F3E]" />
              )}
              {myDisplayName} : {myAnswer ? 'Répondu' : 'À toi de jouer'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              {partnerAnswer ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              ) : (
                <Clock className="w-4 h-4 text-[#6E6065]" />
              )}
              {partnerDisplayName} : {partnerAnswer ? 'Répondu' : 'En attente'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowCustomForm(!showCustomForm)}
            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-medium text-[#9E1F3E] hover:underline cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Écrire une question</span>
          </button>
        </div>

        <h3 className="font-editorial text-2xl sm:text-3xl text-[#1C1719] leading-snug mb-7">
          {quiz.questionText}
        </h3>

        <div className="grid sm:grid-cols-2 gap-3.5">
          {quiz.options.map((opt) => {
            const pickedByMe = myAnswer === opt;
            const pickedByPartner = bothAnswered && partnerAnswer === opt;

            let cardStyle =
              'bg-[#FAF8F6] border-[#E6DCD8] text-[#1C1719] hover:border-[#9E1F3E]';
            if (pickedByMe && pickedByPartner) {
              cardStyle = 'bg-emerald-50 border-emerald-600 text-emerald-950';
            } else if (pickedByMe) {
              cardStyle = 'bg-[#9E1F3E] border-[#9E1F3E] text-white';
            } else if (pickedByPartner) {
              cardStyle = 'bg-[#F5EFEA] border-[#1C1719] text-[#1C1719]';
            }

            return (
              <button
                key={opt}
                type="button"
                disabled={Boolean(myAnswer) || submitting}
                onClick={() => void handleLockAnswer(opt)}
                className={`min-h-[56px] rounded-2xl border px-5 py-4 text-left transition-colors flex flex-col justify-between gap-2 cursor-pointer disabled:cursor-default ${cardStyle}`}
              >
                <span className="text-sm sm:text-base font-medium leading-snug">{opt}</span>
                {bothAnswered && (pickedByMe || pickedByPartner) && (
                  <span className="text-xs opacity-85">
                    {pickedByMe && pickedByPartner
                      ? 'Vous êtes sur la même longueur d’onde !'
                      : pickedByMe
                        ? `Choix de ${myDisplayName}`
                        : `Choix de ${partnerDisplayName}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Simultaneous Reveal Summary */}
        {bothAnswered && (
          <div className="mt-7 pt-6 border-t border-[#F0E8E4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-base font-semibold text-[#1C1719]">
                {isMatched
                  ? 'Accord parfait ! +10 points pour votre complicité'
                  : 'Réponses révélées ! +2 points de découverte'}
              </p>
              <p className="text-sm text-[#5E5256] mt-0.5">
                {myDisplayName} a choisi « {myAnswer} » · {partnerDisplayName} a choisi « {partnerAnswer} »
              </p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleNextQuestion()}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1C1719] text-white text-sm font-medium px-5 py-2.5 hover:bg-[#332A2D] shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Question suivante</span>
            </button>
          </div>
        )}

        {!bothAnswered && myAnswer && (
          <div className="mt-6 pt-5 border-t border-[#F0E8E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#5E5256]">
              Ton choix est verrouillé. En attente de la réponse de {partnerDisplayName} pour révéler les résultats.
            </p>
            <button
              type="button"
              onClick={() => void handleNextQuestion()}
              className="text-xs font-medium text-[#9E1F3E] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Passer cette question
            </button>
          </div>
        )}
      </div>

      {/* Optional Custom Question Composer */}
      {showCustomForm && (
        <form
          onSubmit={handleCreateCustomQuestion}
          className="bg-white border border-[#E6DCD8] rounded-3xl p-6 space-y-4"
        >
          <h4 className="text-lg font-semibold text-[#1C1719]">
            Créer votre propre question de couple
          </h4>
          <div>
            <label className="block text-xs font-medium text-[#5E5256] mb-1">
              Question
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.QUIZ_QUESTION_MAX}
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              placeholder="Ex. Où aimerais-tu qu’on passe notre prochain anniversaire ?"
              className="w-full min-h-[44px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-4 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {customOptions.map((val, idx) => (
              <input
                key={idx}
                type="text"
                required={idx < 2}
                maxLength={LIMITS.QUIZ_ANSWER_MAX}
                value={val}
                onChange={(e) => {
                  const next = [...customOptions];
                  next[idx] = e.target.value;
                  setCustomOptions(next);
                }}
                placeholder={`Choix ${idx + 1}${idx < 2 ? ' (requis)' : ' (optionnel)'}`}
                className="min-h-[42px] rounded-xl border border-[#E6DCD8] bg-[#FAF8F6] px-3.5 text-sm"
              />
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-5 cursor-pointer"
            >
              Lancer cette question
            </button>
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="min-h-[44px] rounded-xl border border-[#E6DCD8] px-4 text-sm text-[#5E5256] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
