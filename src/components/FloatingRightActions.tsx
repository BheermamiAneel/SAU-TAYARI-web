import { memo, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  createFloatingGreetingCoordinator,
  FLOATING_GREETING_DURATION_MS,
  normalizeGreetingRouteKey,
} from '../utils/floatingGreeting';
import { FloatingSauMentorButton } from './FloatingSauMentorButton';
import { FloatingWhatsAppChannelButton } from './FloatingWhatsAppChannelButton';

interface FloatingRightActionsProps {
  hasMobileBottomNav?: boolean;
}

export const FloatingRightActions = memo(function FloatingRightActions({
  hasMobileBottomNav = false,
}: FloatingRightActionsProps) {
  const location = useLocation();
  const routeKey = normalizeGreetingRouteKey(location.pathname);
  const [showGreetingLabels, setShowGreetingLabels] = useState(true);
  const coordinatorRef = useRef<ReturnType<typeof createFloatingGreetingCoordinator> | null>(null);

  useEffect(() => {
    if (!coordinatorRef.current) {
      coordinatorRef.current = createFloatingGreetingCoordinator(
        (visible) => setShowGreetingLabels(visible),
        FLOATING_GREETING_DURATION_MS,
      );
    }
    coordinatorRef.current.visitPathname(routeKey);
  }, [routeKey]);

  useEffect(() => {
    return () => {
      coordinatorRef.current?.dispose();
      coordinatorRef.current = null;
    };
  }, []);

  const bottomPositionClass = hasMobileBottomNav
    ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-6'
    : 'bottom-[calc(1.25rem+env(safe-area-inset-bottom))] lg:bottom-6';

  return (
    <div
      className={`fixed right-2.5 sm:right-5 ${bottomPositionClass} z-30 flex flex-col items-end gap-3 sm:gap-3.5 pointer-events-none`}
    >
      {/* TOP: WhatsApp Floating Hologram + Synchronized Temporary Label */}
      <FloatingWhatsAppChannelButton showLabel={showGreetingLabels} />

      {/* BELOW: SAU Mentor Glowing Robot Hologram + Synchronized Temporary Label */}
      <FloatingSauMentorButton showLabel={showGreetingLabels} />
    </div>
  );
});
