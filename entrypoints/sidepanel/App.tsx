import { useState, useEffect, useCallback } from 'react';
import { browser } from 'wxt/browser';
import type { VocabEntry, MessageResponse } from '@/lib/types';

export default function App() {
  const [vocab, setVocab] = useState<VocabEntry[]>([]);
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchVocab = useCallback(async () => {
    const res = await browser.runtime.sendMessage({
      type: 'getVocab',
      query: query || undefined,
    }) as MessageResponse<VocabEntry[]>;
    if (res.success && res.data) {
      setVocab(res.data.sort((a, b) => b.createdAt - a.createdAt));
    }
  }, [query]);

  useEffect(() => {
    fetchVocab();
  }, [fetchVocab]);

  useEffect(() => {
    const listener = (changes: Record<string, any>, area: string) => {
      if (area === 'local' && changes.readlens_vocab) {
        fetchVocab();
      }
    };
    browser.storage.onChanged.addListener(listener);
    return () => browser.storage.onChanged.removeListener(listener);
  }, [fetchVocab]);

  const handleDelete = async (id: string) => {
    await browser.runtime.sendMessage({ type: 'deleteVocab', id });
    fetchVocab();
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    const now = Date.now();
    const diff = now - ts;
    if (diff < 60000) return '방금 전';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}분 전`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}시간 전`;
    return d.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-lg font-bold">ReadLens</h1>
          <span className="text-xs text-gray-400">{vocab.length} words</span>
        </div>
        <input
          type="text"
          placeholder="단어 검색..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
        />
      </header>

      <div className="divide-y divide-gray-100">
        {vocab.length === 0 && (
          <div className="p-8 text-center text-gray-400 text-sm">
            {query ? '검색 결과가 없습니다' : '저장된 단어가 없습니다'}
          </div>
        )}
        {vocab.map((entry) => (
          <div
            key={entry.id}
            className="px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors"
            onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm">{entry.word}</div>
                <div className="text-xs text-gray-500 mt-0.5 truncate">
                  "{entry.sentence.slice(0, 60)}{entry.sentence.length > 60 ? '...' : ''}"
                </div>
                <div className="text-sm text-gray-700 mt-1">{entry.contextMeaning}</div>
              </div>
              <div className="text-xs text-gray-400 ml-2 whitespace-nowrap">
                {formatDate(entry.createdAt)}
              </div>
            </div>

            {expandedId === entry.id && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <div className="text-xs text-gray-500 mb-1">원문 문장</div>
                <div className="text-sm text-gray-600 italic mb-2">"{entry.sentence}"</div>
                <div className="text-xs text-gray-500 mb-1">사전적 의미</div>
                <div className="text-sm text-gray-600 mb-2">{entry.dictMeaning}</div>
                <div className="text-xs text-gray-500 mb-1">출처</div>
                <a
                  href={entry.pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-500 hover:underline block truncate mb-3"
                >
                  {entry.pageTitle || entry.pageUrl}
                </a>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(entry.id);
                  }}
                  className="text-xs text-red-500 hover:text-red-700 px-2 py-1 border border-red-200 rounded"
                >
                  삭제
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
