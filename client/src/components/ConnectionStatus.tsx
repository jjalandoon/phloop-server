interface ConnectionStatusProps {
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  onReconnect: () => void;
}

export default function ConnectionStatus({ status, onReconnect }: ConnectionStatusProps) {
  if (status === 'connected') {
    return (
      <div className="fixed top-6 left-6 z-10 px-4 py-2 rounded-full bg-palm-green/80 backdrop-blur-sm border border-palm-green flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
        <span className="text-white text-sm font-medium">Connected</span>
      </div>
    );
  }

  const statusConfig = {
    connecting: { color: 'bg-golden-yellow', text: 'Connecting...' },
    disconnected: { color: 'bg-sunset-orange', text: 'Disconnected' },
    error: { color: 'bg-red-500', text: 'Connection Error' },
  };

  const config = statusConfig[status];

  return (
    <div className={`fixed top-6 left-6 z-10 px-4 py-2 rounded-full ${config.color}/80 backdrop-blur-sm border border-white/30 flex items-center gap-3`}>
      <span className="text-white text-sm font-medium">{config.text}</span>
      {(status === 'disconnected' || status === 'error') && (
        <button
          onClick={onReconnect}
          className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded"
        >
          Retry
        </button>
      )}
    </div>
  );
}
