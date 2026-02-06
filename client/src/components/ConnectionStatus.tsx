import { Badge } from './retroui/Badge';
import { Button } from './retroui/Button';

interface ConnectionStatusProps {
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  onReconnect: () => void;
}

const STATUS_CONFIG = {
  connected:    { bg: 'bg-[#2D6A4F]',  text: 'Connected',       showDot: true  },
  connecting:   { bg: 'bg-[#F7931E]',  text: 'Connecting...',    showDot: false },
  disconnected: { bg: 'bg-[#FF6B35]',  text: 'Disconnected',     showDot: false },
  error:        { bg: 'bg-[#E74C3C]',  text: 'Connection Error', showDot: false },
};

export default function ConnectionStatus({ status, onReconnect }: ConnectionStatusProps) {
  const { bg, text, showDot } = STATUS_CONFIG[status];
  const showRetry = status === 'disconnected' || status === 'error';

  return (
    <div className="fixed top-6 left-6 z-40 flex items-center gap-2">
      <Badge variant="solid" className={`${bg} border-black text-white px-3 py-1.5`}>
        {showDot && <span className="w-2 h-2 rounded-full bg-white animate-pulse mr-2 inline-block" />}
        {text}
      </Badge>
      {showRetry && (
        <Button variant="outline" size="sm" onClick={onReconnect} className="border-white/60 text-white">
          Retry
        </Button>
      )}
    </div>
  );
}
