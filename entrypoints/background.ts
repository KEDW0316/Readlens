import { browser } from 'wxt/browser';
import type { MessageRequest, MessageResponse } from '@/lib/types';
import { getCacheKey, getCache, setCache } from '@/lib/storage/cache';
import * as vocab from '@/lib/storage/vocab';
import * as settings from '@/lib/storage/settings';
import * as openai from '@/lib/api/openai';
import { getSettings } from '@/lib/storage/settings';

export default defineBackground(() => {
  // Handle keyboard command: toggle-readlens → send message to active tab
  browser.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle-readlens') {
      const tabs = await browser.tabs.query({ active: true, currentWindow: true });
      const activeTab = tabs[0];
      if (activeTab?.id != null) {
        try {
          await browser.tabs.sendMessage(activeTab.id, { type: 'toggle-readlens' });
        } catch {
          // Tab may not have a content script injected; silently ignore
        }
      }
    }
  });

  // Main message handler
  browser.runtime.onMessage.addListener(
    (message: MessageRequest, _sender, sendResponse): true => {
      handleMessage(message)
        .then((response) => sendResponse(response))
        .catch((err) => {
          sendResponse({
            success: false,
            error: err instanceof Error ? err.message : String(err),
          } satisfies MessageResponse);
        });
      // Return true to indicate async response
      return true;
    },
  );
});

async function handleMessage(message: MessageRequest): Promise<MessageResponse> {
  switch (message.type) {
    case 'translateWord': {
      const { word, sentence, pageTitle } = message;
      const { language, model } = await getSettings();
      const cacheKey = await getCacheKey(word, sentence, language, model);
      const cached = await getCache(cacheKey);
      if (cached) {
        return { success: true, data: cached };
      }
      const result = await openai.translateWord(word, sentence, pageTitle);
      await setCache(cacheKey, result);
      return { success: true, data: result };
    }

    case 'translateSentence': {
      const { sentence, pageTitle, documentType } = message;
      const { language, model } = await getSettings();
      const cacheKey = await getCacheKey('__sentence__', sentence, language, model);
      const cached = await getCache(cacheKey);
      if (cached) {
        return { success: true, data: cached };
      }
      const result = await openai.translateSentence(sentence, pageTitle, documentType);
      await setCache(cacheKey, result);
      return { success: true, data: result };
    }

    case 'saveVocab': {
      const saved = await vocab.saveVocab(message.entry);
      return { success: true, data: saved };
    }

    case 'getVocab': {
      const entries = await vocab.getVocab(message.query);
      return { success: true, data: entries };
    }

    case 'getSettings': {
      const currentSettings = await settings.getSettings();
      return { success: true, data: currentSettings };
    }

    default: {
      return { success: false, error: 'Unknown message type' };
    }
  }
}
