import * as Notifications from 'expo-notifications';
import { formatHm } from './format';

/**
 * REG-836: la guida si è chiusa da sola con l'app non a schermo → notifica
 * locale. Il tocco apre l'app, che mostra il riepilogo (`RoadController`).
 * Senza permesso notifiche non succede niente: la guida è chiusa comunque.
 */
export async function notifyRoadAutoEnded(endedAt: number, who: string | null) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Guida chiusa da sola alle ${formatHm(endedAt)}`,
        body: who ? `La guida con ${who} è finita e il GPS è spento.` : 'La guida è finita e il GPS è spento.',
        data: { kind: 'road_auto_ended' },
      },
      trigger: null,
    });
  } catch {
    // niente notifica: resta il riepilogo all'apertura
  }
}
