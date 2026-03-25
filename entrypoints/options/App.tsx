import { useState, useEffect } from 'react';
import { browser } from 'wxt/browser';
import type { Settings, MessageResponse, LLMProvider } from '@/lib/types';
import { LLM_PRESETS } from '@/lib/constants';

const PROVIDER_LABELS: Record<LLMProvider, string> = {
  openai: 'OpenAI',
  ollama: 'Ollama (로컬)',
  openrouter: 'OpenRouter',
  custom: 'Custom',
};

export default function App() {
  const [provider, setProvider] = useState<LLMProvider>('openai');
  const [apiEndpoint, setApiEndpoint] = useState('https://api.openai.com');
  const [model, setModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [language, setLanguage] = useState('ko');
  const [showKey, setShowKey] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const res = (await browser.runtime.sendMessage({
        type: 'getSettings',
      })) as MessageResponse<Settings>;
      if (res.success && res.data) {
        setProvider(res.data.provider || 'openai');
        setApiEndpoint(res.data.apiEndpoint || 'https://api.openai.com');
        setModel(res.data.model || 'gpt-4o-mini');
        setApiKey(res.data.apiKey || '');
        setLanguage(res.data.language || 'ko');
      }
    })();
  }, []);

  const handleProviderChange = (newProvider: LLMProvider) => {
    setProvider(newProvider);
    const preset = LLM_PRESETS[newProvider];
    if (preset) {
      setApiEndpoint(preset.endpoint);
      setModel(preset.defaultModel);
    }
  };

  const handleSave = async () => {
    setError('');
    setSaved(false);

    const preset = LLM_PRESETS[provider];
    if (preset?.requiresKey && !apiKey.trim()) {
      setError('API 키를 입력해주세요');
      return;
    }

    if (!apiEndpoint.trim()) {
      setError('API 엔드포인트를 입력해주세요');
      return;
    }

    if (!model.trim()) {
      setError('모델명을 입력해주세요');
      return;
    }

    try {
      await browser.storage.local.set({
        readlens_settings: {
          provider,
          apiEndpoint: apiEndpoint.trim(),
          model: model.trim(),
          apiKey: apiKey.trim(),
          language,
        },
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      setError('저장에 실패했습니다');
    }
  };

  const maskKey = (key: string) => {
    if (!key) return '';
    if (key.length <= 8) return '****';
    return key.slice(0, 4) + '****' + key.slice(-4);
  };

  const preset = LLM_PRESETS[provider];
  const isCustomEndpoint = provider === 'custom';
  const requiresKey = preset?.requiresKey ?? true;

  return (
    <div className="min-h-screen bg-gray-50 flex items-start justify-center pt-16">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h1 className="text-xl font-bold mb-6">ReadLens 설정</h1>

        {/* LLM Provider */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            LLM 제공자
          </label>
          <select
            value={provider}
            onChange={(e) => handleProviderChange(e.target.value as LLMProvider)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
          >
            {Object.entries(PROVIDER_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {/* API Endpoint */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            API 엔드포인트
          </label>
          <input
            type="text"
            value={apiEndpoint}
            onChange={(e) => setApiEndpoint(e.target.value)}
            placeholder="https://api.openai.com"
            disabled={!isCustomEndpoint}
            className={`w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent ${
              !isCustomEndpoint ? 'bg-gray-50 text-gray-500' : ''
            }`}
          />
          {!isCustomEndpoint && (
            <p className="text-xs text-gray-400 mt-1">
              프리셋 선택 시 자동 설정됩니다
            </p>
          )}
        </div>

        {/* Model */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            모델
          </label>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
          />
        </div>

        {/* API Key */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            API 키 {!requiresKey && <span className="text-gray-400 font-normal">(선택사항)</span>}
          </label>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={requiresKey ? 'API 키를 입력하세요' : '키 없이 사용 가능'}
              className="w-full px-3 py-2 pr-20 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500 hover:text-gray-700 px-2 py-1"
            >
              {showKey ? '숨기기' : '보기'}
            </button>
          </div>
          {apiKey && !showKey && (
            <div className="text-xs text-gray-400 mt-1">{maskKey(apiKey)}</div>
          )}
          {provider === 'openai' && (
            <p className="text-xs text-gray-400 mt-2">
              <a
                href="https://platform.openai.com/api-keys"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                OpenAI API 키 발급받기
              </a>
            </p>
          )}
          {provider === 'openrouter' && (
            <p className="text-xs text-gray-400 mt-2">
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                OpenRouter API 키 발급받기
              </a>
            </p>
          )}
        </div>

        {/* Language */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            번역 언어
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
          >
            <option value="ko">한국어</option>
            <option value="ja" disabled>日本語 (v2)</option>
            <option value="zh" disabled>中文 (v2)</option>
          </select>
        </div>

        {/* Shortcut */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            단축키
          </label>
          <div className="px-3 py-2 text-sm bg-gray-100 rounded-lg text-gray-600">
            <kbd className="px-2 py-0.5 bg-white border border-gray-300 rounded text-xs font-mono">
              Alt
            </kbd>
            {' + '}
            <kbd className="px-2 py-0.5 bg-white border border-gray-300 rounded text-xs font-mono">
              R
            </kbd>
            <span className="ml-2 text-gray-400">번역 모드 토글</span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Chrome 설정 &gt; 확장 프로그램 &gt; 단축키에서 변경 가능
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
            {error}
          </div>
        )}

        {saved && (
          <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-600">
            저장되었습니다
          </div>
        )}

        <button
          onClick={handleSave}
          className="w-full py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
        >
          저장
        </button>
      </div>
    </div>
  );
}
