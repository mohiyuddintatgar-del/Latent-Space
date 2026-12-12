import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Navigation,
  ShieldAlert,
  EyeOff,
} from 'lucide-react';
import { Badge } from './badge';
import { ResponderProgressStatus } from '@/lib/types';

export function ResponderStatusBadge({
  status,
}: {
  status: ResponderProgressStatus;
}) {
  switch (status) {
    case 'pending':
      return (
        <Badge variant="amber">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Waiting</span>
        </Badge>
      );
    case 'acknowledged':
      return (
        <Badge variant="amber">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Acknowledged</span>
        </Badge>
      );
    case 'en_route':
      return (
        <Badge variant="amber">
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          <span>En Route</span>
        </Badge>
      );
    case 'resolved':
      return (
        <Badge variant="safe">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Resolved</span>
        </Badge>
      );
  }
}

export function AlertStatusBadge({
  status,
  isSharing,
}: {
  status: 'active' | 'resolved';
  isSharing: boolean;
}) {
  if (status === 'resolved') {
    return (
      <Badge variant="safe">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Safe · Resolved</span>
      </Badge>
    );
  }
  if (!isSharing) {
    return (
      <Badge variant="amber">
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Active · Location Hidden</span>
      </Badge>
    );
  }
  return (
    <Badge variant="danger">
      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Active SOS</span>
    </Badge>
  );
}

export function EscalatedBadge({ escalated }: { escalated: boolean }) {
  if (!escalated) return null;
  return (
    <Badge variant="amber">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Escalated to Secondary</span>
    </Badge>
  );
}
