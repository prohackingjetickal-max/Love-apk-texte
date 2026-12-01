import React, {useEffect, useState} from 'react';
import {Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, RotateCcw, Trophy} from 'lucide-react';
import {doc, onSnapshot, serverTimestamp, setDoc, updateDoc} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {BOARD_TILES} from '../data/gameContent';
import {playRomanticChime, triggerTapVibration} from '../utils/feedback';
import type {BoardState, CoupleRoom, TileType} from '../types';

interface BoardGameModuleProps {
  couple: CoupleRoom;
  currentUid: string;
}

const DICE_ICONS = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6];

const TILE_LABELS: Record<TileType, string> = {
  depart: 'Départ',
  gage: 'Gage doux',
  defi: 'Défi',
  question: 'Question',
  bonus: 'Bonus',
  arrivee: 'Arrivée',
};

export const BoardGameModule: React.FC<BoardGameModuleProps> = ({couple, currentUid}) => {
  const [board, setBoard] = useState<BoardState | null>(null);
  const [loading, setLoading] = useState(true);
  const [rolling, setRolling] = useState(false);

  const boardPath = `couples/${couple.id}/boardState/current`;
  const myRole: 'user1' | 'user2' = currentUid === couple.user1Id ? 'user1' : 'user2';

  useEffect(() => {
    const ref = doc(db, 'couples', couple.id, 'boardState', 'current');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setBoard(snap.data() as BoardState);
        } else {
          setBoard(null);
        }
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, boardPath);
      },
    );
    return () => unsub();
  }, [couple.id, boardPath]);

  const initBoard = async () => {
    setRolling(true);
    try {
      await setDoc(doc(db, 'couples', couple.id, 'boardState', 'current'), {
        user1Pos: 0,
        user2Pos: 0,
        currentTurnUid: couple.user1Id,
        lastDice: 0,
        lastRollByUid: '',
        activeTileIndex: 0,
        activePrompt: BOARD_TILES[0].prompt,
        activePromptType: 'depart',
        roundCount: 0,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, boardPath);
    } finally {
      setRolling(false);
    }
  };

  const handleRollDice = async () => {
    if (!board || rolling) return;
    const isPaired = couple.status === 'paired' && Boolean(couple.user2Id);
    if (isPaired && board.currentTurnUid && board.currentTurnUid !== currentUid) {
      return;
    }

    setRolling(true);
    triggerTapVibration();
    playRomanticChime('dice');

    // Brief tactile roll feel
    await new Promise((r) => setTimeout(r, 260));

    const dice = Math.floor(Math.random() * 6) + 1;
    const currentPos = myRole === 'user1' ? board.user1Pos : board.user2Pos;
    const landedIndex = Math.min(30, currentPos + dice);
    const landedTile = BOARD_TILES[landedIndex];
    const finalIndex = landedTile.bonusSteps
      ? Math.min(30, landedIndex + landedTile.bonusSteps)
      : landedIndex;

    const nextTurnUid = isPaired
      ? currentUid === couple.user1Id
        ? couple.user2Id
        : couple.user1Id
      : couple.user1Id;

    try {
      await updateDoc(doc(db, 'couples', couple.id, 'boardState', 'current'), {
        user1Pos: myRole === 'user1' ? finalIndex : board.user1Pos,
        user2Pos: myRole === 'user2' ? finalIndex : board.user2Pos,
        currentTurnUid: nextTurnUid,
        lastDice: dice,
        lastRollByUid: currentUid,
        activeTileIndex: finalIndex,
        activePrompt: landedTile.prompt,
        activePromptType: landedTile.type,
        roundCount: board.roundCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, boardPath);
    } finally {
      setRolling(false);
    }
  };

  const handleResetBoard = async () => {
    if (rolling) return;
    setRolling(true);
    try {
      await updateDoc(doc(db, 'couples', couple.id, 'boardState', 'current'), {
        user1Pos: 0,
        user2Pos: 0,
        currentTurnUid: couple.user1Id,
        lastDice: 0,
        lastRollByUid: '',
        activeTileIndex: 0,
        activePrompt: BOARD_TILES[0].prompt,
        activePromptType: 'depart',
        roundCount: 0,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, boardPath);
    } finally {
      setRolling(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 text-center text-sm text-[#5E5256]">
        Chargement du plateau...
      </div>
    );
  }

  if (!board) {
    return (
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-8 sm:p-10 text-center max-w-xl mx-auto">
        <h2 className="text-3xl font-semibold text-[#1C1719] mb-3">
          Plateau des Dés Amoureux
        </h2>
        <p className="text-sm text-[#5E5256] leading-relaxed mb-6">
          Un parcours de 30 cases synchronisé en direct. À tour de rôle, lancez le dé et relevez gages doux, questions profondes et défis romantiques jusqu’à la Couronne d’Amour.
        </p>
        <button
          type="button"
          disabled={rolling}
          onClick={() => void initBoard()}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E1F3E] text-white text-sm font-medium px-6 py-3 hover:bg-[#841833] cursor-pointer"
        >
          <Dice5 className="w-4 h-4" />
          <span>Installer le plateau</span>
        </button>
      </div>
    );
  }

  const isPaired = couple.status === 'paired' && Boolean(couple.user2Id);
  const isMyTurn = !isPaired || board.currentTurnUid === currentUid || !board.currentTurnUid;
  const turnOwnerName =
    board.currentTurnUid === couple.user2Id
      ? couple.user2Name || 'Partenaire'
      : couple.user1Name;
  const hasWinner = board.user1Pos >= 30 || board.user2Pos >= 30;
  const winnerName =
    board.user1Pos >= 30 ? couple.user1Name : couple.user2Name || 'Partenaire';

  const DiceIcon = board.lastDice >= 1 && board.lastDice <= 6 ? DICE_ICONS[board.lastDice - 1] : Dice5;

  return (
    <div className="space-y-6">
      {/* Control & Active Card Header */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E6DCD8] rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-[#6E6065]">
                Tour <span className="font-mono tabular-nums">{board.roundCount}</span> · 30 cases
              </span>
              <button
                type="button"
                onClick={() => void handleResetBoard()}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5E5256] hover:text-[#1C1719] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Recommencer</span>
              </button>
            </div>

            <div className="flex items-center gap-4 my-4">
              <div className="w-16 h-16 rounded-2xl bg-[#F5EFEA] border border-[#E6DCD8] flex items-center justify-center text-[#9E1F3E] shrink-0">
                <DiceIcon className="w-9 h-9" />
              </div>
              <div>
                {hasWinner ? (
                  <p className="text-lg font-semibold text-[#9E1F3E] flex items-center gap-2">
                    <Trophy className="w-5 h-5" />
                    {winnerName} a atteint la case 30 !
                  </p>
                ) : (
                  <>
                    <p className="text-xs text-[#6E6065]">Tour actuel</p>
                    <p className="text-xl font-semibold text-[#1C1719]">
                      {isMyTurn ? 'À toi de lancer le dé' : `Au tour de ${turnOwnerName}`}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-[#F0E8E4]">
              <div className="flex items-center justify-between bg-[#FAF8F6] rounded-xl px-3 py-2.5 border border-[#E6DCD8]">
                <span className="font-medium text-[#1C1719] truncate">{couple.user1Name}</span>
                <span className="font-mono font-semibold text-[#1C1719] tabular-nums">
                  Case {board.user1Pos}
                </span>
              </div>
              <div className="flex items-center justify-between bg-[#FAF8F6] rounded-xl px-3 py-2.5 border border-[#E6DCD8]">
                <span className="font-medium text-[#9E1F3E] truncate">
                  {couple.user2Name || 'Partenaire'}
                </span>
                <span className="font-mono font-semibold text-[#9E1F3E] tabular-nums">
                  Case {board.user2Pos}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!isMyTurn || rolling || hasWinner}
            onClick={() => void handleRollDice()}
            className="mt-5 w-full min-h-[48px] rounded-xl bg-[#9E1F3E] text-white text-sm font-semibold px-5 py-3 hover:bg-[#841833] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {hasWinner
              ? 'Partie terminée'
              : rolling
                ? 'Lancer en cours...'
                : isMyTurn
                  ? 'Lancer le dé'
                  : `En attente de ${turnOwnerName}`}
          </button>
        </div>

        {/* Active Tile Prompt */}
        <div className="lg:col-span-7 bg-white border border-[#E6DCD8] rounded-3xl p-6 sm:p-8 flex flex-col justify-center">
          <p className="text-xs font-medium text-[#9E1F3E] mb-2">
            Case <span className="font-mono tabular-nums">{board.activeTileIndex}</span> ·{' '}
            {TILE_LABELS[board.activePromptType]}
          </p>
          <h3 className="font-editorial text-2xl sm:text-3xl text-[#1C1719] leading-snug mb-3">
            {BOARD_TILES[board.activeTileIndex]?.title ?? 'Case du parcours'}
          </h3>
          <p className="text-base text-[#3F3639] leading-relaxed">
            {board.activePrompt}
          </p>
        </div>
      </div>

      {/* 30-Tile Interactive Serpentine Grid */}
      <div className="bg-white border border-[#E6DCD8] rounded-3xl p-4 sm:p-6">
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {BOARD_TILES.map((tile) => {
            const p1Here = board.user1Pos === tile.index;
            const p2Here = board.user2Pos === tile.index;
            const isCurrent = board.activeTileIndex === tile.index;

            return (
              <div
                key={tile.index}
                className={`rounded-2xl border p-3 min-h-[86px] flex flex-col justify-between transition-colors ${
                  isCurrent
                    ? 'bg-[#F5EFEA] border-[#9E1F3E]'
                    : tile.type === 'arrivee'
                      ? 'bg-[#9E1F3E]/5 border-[#9E1F3E]/40'
                      : 'bg-[#FAF8F6] border-[#E6DCD8]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-semibold text-[#6E6065] tabular-nums">
                    {tile.index === 0 ? '00' : String(tile.index).padStart(2, '0')}
                  </span>
                  <span className="text-[11px] font-medium text-[#9E1F3E]">
                    {TILE_LABELS[tile.type]}
                  </span>
                </div>

                <p className="text-xs font-semibold text-[#1C1719] line-clamp-1 my-1">
                  {tile.title}
                </p>

                <div className="flex items-center gap-1.5 min-h-[20px]">
                  {p1Here && (
                    <span
                      title={couple.user1Name}
                      className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-[#1C1719] text-white text-[10px] font-semibold truncate max-w-[64px]"
                    >
                      {couple.user1Name.slice(0, 6)}
                    </span>
                  )}
                  {p2Here && (
                    <span
                      title={couple.user2Name || 'Partenaire'}
                      className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-[#9E1F3E] text-white text-[10px] font-semibold truncate max-w-[64px]"
                    >
                      {(couple.user2Name || 'P2').slice(0, 6)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
