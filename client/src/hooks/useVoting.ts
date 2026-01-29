import { useReducer, useCallback, useEffect } from 'react';
import { useSocketContext } from '../contexts/SocketContext';

interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface TimerInfo {
  startTime: number;
  durationMs: number;
  remainingMs: number;
  elapsedMs: number;
}

interface VotingState {
  directions: Direction[];
  votedPano: string | null;
  cycleTimestamp: string | null;
  timerInfo: TimerInfo | null;
  feedback: {
    type: 'success' | 'error';
    message: string;
  } | null;
}

type VotingAction =
  | { type: 'SET_DIRECTIONS'; payload: { directions: Direction[]; timestamp: string; timer: TimerInfo } }
  | { type: 'SET_VOTED_PANO'; payload: string | null }
  | { type: 'SET_FEEDBACK'; payload: { type: 'success' | 'error'; message: string } | null }
  | { type: 'CLEAR_FEEDBACK' };

const initialVotingState: VotingState = {
  directions: [],
  votedPano: null,
  cycleTimestamp: null,
  timerInfo: null,
  feedback: null,
};

function votingReducer(state: VotingState, action: VotingAction): VotingState {
  switch (action.type) {
    case 'SET_DIRECTIONS':
      return {
        ...state,
        directions: action.payload.directions,
        cycleTimestamp: action.payload.timestamp,
        timerInfo: action.payload.timer,
        votedPano: null, // Reset voted status on new cycle
      };
    case 'SET_VOTED_PANO':
      return { ...state, votedPano: action.payload };
    case 'SET_FEEDBACK':
      return { ...state, feedback: action.payload };
    case 'CLEAR_FEEDBACK':
      return { ...state, feedback: null };
    default:
      return state;
  }
}

export function useVoting() {
  const [state, dispatch] = useReducer(votingReducer, initialVotingState);
  const { socket, status, reconnect } = useSocketContext();

  useEffect(() => {
    if (!socket) {
      console.log('⏳ Voting: Waiting for socket connection...');
      return;
    }

    console.log('🎧 Setting up voting event listeners');

    const handleVoteCycle = (data: {
      directions: Direction[];
      timestamp: string;
      timer: TimerInfo;
    }) => {
      console.log('🗳️ NEW VOTE CYCLE received:', {
        directionCount: data.directions.length,
        timestamp: data.timestamp,
        timer: {
          startTime: new Date(data.timer.startTime).toISOString(),
          durationMs: data.timer.durationMs,
          remainingMs: data.timer.remainingMs,
        },
      });
      dispatch({
        type: 'SET_DIRECTIONS',
        payload: {
          directions: data.directions,
          timestamp: data.timestamp,
          timer: data.timer,
        },
      });
      console.log('✅ Timer info dispatched to reducer');
    };

    const handleVoteSuccess = (data: { message: string; pano: string }) => {
      console.log('✅ Vote success:', data);
      dispatch({
        type: 'SET_FEEDBACK',
        payload: { type: 'success', message: data.message },
      });
      setTimeout(() => dispatch({ type: 'CLEAR_FEEDBACK' }), 3000);
    };

    const handleVoteError = (data: { message: string; pano?: string }) => {
      console.log('❌ Vote error:', data);
      dispatch({
        type: 'SET_FEEDBACK',
        payload: { type: 'error', message: data.message },
      });
      dispatch({ type: 'SET_VOTED_PANO', payload: null });
      setTimeout(() => dispatch({ type: 'CLEAR_FEEDBACK' }), 3000);
    };

    socket.on('vote_cycle', handleVoteCycle);
    socket.on('vote_success', handleVoteSuccess);
    socket.on('vote_error', handleVoteError);

    console.log('✅ Voting event listeners attached');

    return () => {
      socket.off('vote_cycle', handleVoteCycle);
      socket.off('vote_success', handleVoteSuccess);
      socket.off('vote_error', handleVoteError);
      console.log('🔇 Voting event listeners removed');
    };
  }, [socket]);

  const vote = useCallback(
    (pano: string) => {
      if (state.votedPano || !socket) return;
      dispatch({ type: 'SET_VOTED_PANO', payload: pano });
      socket.emit('vote', { pano }, (response) => {
        console.log('Vote response:', response);
      });
    },
    [state.votedPano, socket]
  );

  return {
    directions: state.directions,
    votedPano: state.votedPano,
    cycleTimestamp: state.cycleTimestamp,
    timerInfo: state.timerInfo,
    canVote: !state.votedPano,
    vote,
    feedback: state.feedback,
    connectionStatus: status,
    reconnect,
  };
}
