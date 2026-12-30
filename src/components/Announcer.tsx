import { useEffect, useState } from 'react';
import { plural } from '../format.ts';
import { isActive, type Item, type Queue } from '../queue/queue.ts';

/**
 * Ajouts et fin de lot, annoncés aux lecteurs d'écran. Une seule zone pour toute la page, toujours
 * présente : une zone qui apparaît avec son texte n'est pas lue de façon fiable. Les étapes de
 * chaque image, trop bavardes, restent muettes.
 */
export function Announcer({ queue }: { queue: Queue }) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let count = queue.getSnapshot().length;
    let active = queue.getSnapshot().some(isActive);
    return queue.subscribe(() => {
      const items = queue.getSnapshot();
      const added = items.length - count;
      const wasActive = active;
      count = items.length;
      active = items.some(isActive);
      if (added > 0) setMessage(`${plural(added, 'image ajoutée', 'images ajoutées')}.${active ? '' : ` ${summary(items)}`}`);
      else if (wasActive && !active) setMessage(summary(items));
      // Vidée au départ d'une relance : le même bilan, à la fin, sera lu de nouveau.
      else if (!wasActive && active) setMessage('');
    });
  }, [queue]);
  return (
    <p className="visually-hidden" role="status">
      {message}
    </p>
  );
}

function summary(items: readonly Item[]): string {
  if (items.length === 0) return '';
  const count = (kind: Item['state']['kind']) => items.filter((item) => item.state.kind === kind).length;
  const [done, failed, cancelled] = [count('done'), count('error'), count('cancelled')];
  const parts = [
    done && plural(done, 'image prête', 'images prêtes'),
    failed && `${String(failed)} en erreur`,
    cancelled && plural(cancelled, 'annulée', 'annulées'),
  ].filter(Boolean);
  return `Traitement fini : ${parts.join(', ')}.`;
}
