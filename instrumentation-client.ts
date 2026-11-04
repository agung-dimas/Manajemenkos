import { initBotId } from 'botid/client/core';

// BotID client tidak diperlukan saat development karena /api/verify memakai bypass HUMAN.
if (process.env.NODE_ENV === 'production') {
  initBotId({
    protect: [
      {
        path: '/login',
        method: 'POST',
      },
      {
        path: '/tenant/login',
        method: 'POST',
      },
      {
        path: '/api/verify',
        method: 'POST',
        advancedOptions: { checkLevel: 'basic' },
      },
    ],
  });
}
