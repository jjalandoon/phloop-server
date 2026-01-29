interface VoteFeedbackProps {
  type: 'success' | 'error';
  message: string;
}

export default function VoteFeedback({ type, message }: VoteFeedbackProps) {
  const isSuccess = type === 'success';

  return (
    <div className={`
      fixed top-20 left-1/2 transform -translate-x-1/2 z-20
      px-6 py-3 rounded-2xl backdrop-blur-md
      border-2 ${isSuccess ? 'bg-palm-green/80 border-palm-green' : 'bg-sunset-orange/80 border-sunset-orange'}
      animate-slide-down shadow-2xl
    `}>
      <div className="flex items-center gap-3">
        <span className="text-2xl">{isSuccess ? '✓' : '✗'}</span>
        <span className="text-white font-medium">{message}</span>
      </div>
    </div>
  );
}
