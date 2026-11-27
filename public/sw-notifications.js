// Service worker extension for Becoming habit notifications and actions
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};
  notification.close();

  if (action === 'snooze' && data.habitName) {
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(() => {
          self.registration
            .showNotification(`Reminder: ${data.habitName}`, {
              body: data.body || 'Snoozed reminder — time to check in.',
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: data.tag || `becoming-snooze-${data.habitId || 'daily'}`,
              data,
              actions: [
                { action: 'mark-done', title: 'Mark done' },
                { action: 'snooze', title: 'Snooze 15 min' },
              ],
            })
            .finally(resolve);
        }, 15 * 60 * 1000);
      })
    );
    return;
  }

  if (action === 'mark-done' && data.habitId && data.dateKey) {
    event.waitUntil(
      (async () => {
        await markHabitDoneInIndexedDB(data.habitId, data.dateKey);
        const allClients = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of allClients) {
          client.postMessage({
            type: 'HABIT_MARKED_DONE',
            habitId: data.habitId,
            dateKey: data.dateKey,
          });
        }
      })()
    );
    return;
  }

  // Default click: focus existing window or open app
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
      return undefined;
    })
  );
});

function markHabitDoneInIndexedDB(habitId, dateKey) {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open('BecomingDB');
      req.onerror = () => resolve();
      req.onsuccess = () => {
        const db = req.result;
        if (
          !db.objectStoreNames.contains('dayRecords') ||
          !db.objectStoreNames.contains('habits')
        ) {
          db.close();
          resolve();
          return;
        }
        const tx = db.transaction(['habits', 'dayRecords'], 'readwrite');
        const habitsStore = tx.objectStore('habits');
        const recordsStore = tx.objectStore('dayRecords');
        const habitReq = habitsStore.get(habitId);
        habitReq.onsuccess = () => {
          const habit = habitReq.result;
          if (!habit) return;
          const target = Math.max(1, habit.targetPerDay || 1);
          const now = new Date().toISOString();
          const idx = recordsStore.index('habitId_date');
          const existingReq = idx.get([habitId, dateKey]);
          existingReq.onsuccess = () => {
            const existing = existingReq.result;
            const record = existing
              ? {
                  ...existing,
                  status: 'completed',
                  count: Math.max(existing.count || 0, target),
                  completedAt: now,
                  updatedAt: now,
                }
              : {
                  id:
                    typeof crypto !== 'undefined' && crypto.randomUUID
                      ? crypto.randomUUID()
                      : `${habitId}_${dateKey}_${Date.now()}`,
                  habitId,
                  date: dateKey,
                  status: 'completed',
                  count: target,
                  completedAt: now,
                  note: '',
                  edited: false,
                  snapshot: {
                    name: habit.name,
                    categoryName: habit.categoryName || 'Personal development',
                    scheduled: true,
                    target,
                  },
                  createdAt: now,
                  updatedAt: now,
                };
            recordsStore.put(record);
          };
        };
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      };
    } catch {
      resolve();
    }
  });
}
