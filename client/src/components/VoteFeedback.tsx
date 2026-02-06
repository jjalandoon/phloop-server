import Alert from './retroui/Alert';

interface VoteFeedbackProps {
  type: 'success' | 'error';
  message: string;
}

export default function VoteFeedback({ type, message }: VoteFeedbackProps) {
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-slide-down">
      <Alert status={type}>
        <Alert.Title>
          <span className="mr-2">{type === 'success' ? '✓' : '✗'}</span>
          {message}
        </Alert.Title>
      </Alert>
    </div>
  );
}
