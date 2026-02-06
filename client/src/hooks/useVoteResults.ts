import { useEffect, useState } from 'react';
import { useSocketContext } from '../contexts/SocketContext';

interface VoteCountsData {
  counts: Record<string, number>;
  totalVotes: number;
  totalVoters: number;
  timestamp: string;
}

export function useVoteResults() {
  const [results, setResults] = useState<Record<string, number>>({});
  const [totalVotes, setTotalVotes] = useState(0);
  const [totalVoters, setTotalVoters] = useState(0);
  const { socket } = useSocketContext();

  useEffect(() => {
    if (!socket) return;

    const handleVoteCounts = (data: VoteCountsData) => {
      console.log('📊 Vote counts received:', data);
      setResults(data.counts);
      setTotalVotes(data.totalVotes);
      setTotalVoters(data.totalVoters);
    };

    // Reset counts when a new vote cycle starts
    const handleVoteCycle = () => {
      setResults({});
      setTotalVotes(0);
      setTotalVoters(0);
    };

    socket.on('vote_counts', handleVoteCounts);
    socket.on('vote_cycle', handleVoteCycle);

    return () => {
      socket.off('vote_counts', handleVoteCounts);
      socket.off('vote_cycle', handleVoteCycle);
    };
  }, [socket]);

  return { results, totalVotes, totalVoters };
}
