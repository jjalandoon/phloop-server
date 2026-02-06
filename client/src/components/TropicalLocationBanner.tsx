import { BeachUmbrella } from './BeachUmbrella';

interface TropicalLocationBannerProps {
  currentLocation: string | null;
  destination: string | null;
}

export default function TropicalLocationBanner({ currentLocation, destination }: TropicalLocationBannerProps) {
  return (
    <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
      {/* Beach Umbrella on top */}
      <div className="animate-sway">
        <BeachUmbrella className="w-16 h-20" />
      </div>

      {/* Signpost container */}
      <div className="flex flex-col items-center gap-2 mt-2">
        {/* Current Location Sign (pointing left) */}
        {currentLocation && (
          <div className="relative">
            {/* Rope */}
            <div className="absolute -top-2 left-1/2 w-0.5 h-4 bg-rope-brown" />

            <div className="wood-texture rounded-lg shadow-wood border-2 border-wood-dark/40 px-6 py-2 relative">
              {/* Arrow pointing left */}
              <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full">
                <div className="w-0 h-0 border-t-[12px] border-t-transparent border-r-[20px] border-r-wood-medium border-b-[12px] border-b-transparent" />
              </div>

              <div className="text-sm font-bold text-wood-dark drop-shadow-sm">
                📍 {currentLocation}
              </div>
            </div>
          </div>
        )}

        {/* Destination Sign (pointing right) */}
        {destination && (
          <div className="relative">
            {/* Rope */}
            <div className="absolute -top-2 left-1/2 w-0.5 h-4 bg-rope-brown" />

            <div className="wood-texture rounded-lg shadow-wood border-2 border-wood-dark/40 px-6 py-2 relative">
              {/* Arrow pointing right */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full">
                <div className="w-0 h-0 border-t-[12px] border-t-transparent border-l-[20px] border-l-wood-medium border-b-[12px] border-b-transparent" />
              </div>

              <div className="text-sm font-bold text-wood-dark drop-shadow-sm">
                🎯 {destination}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
