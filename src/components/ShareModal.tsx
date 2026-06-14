import { useState, useMemo } from 'react';
import { X, Copy, Check, Link, MessageSquare, AlertCircle, Sparkles } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { ShareService, type GenerateShareResult } from '@/services/ShareService';

interface Props {
  open: boolean;
  onClose: () => void;
}

type CopyTarget = 'url' | 'text';

export default function ShareModal({ open, onClose }: Props) {
  const { stallItems, products, discountRules, selectedScene, simulationHours } = useAppStore();
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shareResult = useMemo<GenerateShareResult | null>(() => {
    if (!open) return null;
    setError(null);
    try {
      const snapshot = ShareService.createSnapshot({
        stallItems,
        products,
        discountRules,
        selectedSceneId: selectedScene?.id || 's1',
        simulationHours,
      });
      return ShareService.generateShare(snapshot);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '生成分享失败';
      setError(msg);
      return null;
    }
  }, [open, stallItems, products, discountRules, selectedScene, simulationHours]);

  const shareText = useMemo(() => {
    if (!shareResult) return '';
    const snapshot = ShareService.createSnapshot({
      stallItems,
      products,
      discountRules,
      selectedSceneId: selectedScene?.id || 's1',
      simulationHours,
    });
    return ShareService.generateShareText(snapshot) + `\n\n🔗 链接：${shareResult.shareUrl}`;
  }, [shareResult, stallItems, products, discountRules, selectedScene, simulationHours]);

  const handleCopy = async (target: CopyTarget) => {
    try {
      const text = target === 'url' ? shareResult?.shareUrl || '' : shareText;
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2000);
    } catch (e) {
      setError('复制失败，请手动选择文本复制');
    }
  };

  if (!open) return null;

  const compressionRatio = shareResult
    ? Math.round((1 - shareResult.compressedLength / shareResult.rawLength) * 100)
    : 0;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="relative bg-gradient-to-r from-orange-500 via-pink-500 to-purple-500 p-5">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-yellow-300 via-pink-300 to-cyan-300" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">分享方案</h2>
                <p className="text-xs text-white/80 mt-0.5">生成链接或口令发给好友</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {shareResult && (
            <>
              <div className="p-4 bg-gradient-to-br from-orange-50 to-pink-50 border border-orange-200 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  {shareResult.type === 'url' ? (
                    <>
                      <Link className="w-4 h-4 text-orange-500" />
                      <span className="text-sm font-medium text-gray-700">分享链接</span>
                      <span className="ml-auto text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full">
                        直链模式
                      </span>
                    </>
                  ) : (
                    <>
                      <MessageSquare className="w-4 h-4 text-purple-500" />
                      <span className="text-sm font-medium text-gray-700">口令链接</span>
                      <span className="ml-auto text-xs text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                        本地存储 · 7天有效
                      </span>
                    </>
                  )}
                </div>

                <div className="relative group">
                  <textarea
                    readOnly
                    value={shareResult.shareUrl}
                    className="w-full h-20 p-3 pr-12 text-xs bg-white border border-gray-200 rounded-lg resize-none font-mono break-all focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                  <button
                    onClick={() => handleCopy('url')}
                    className={`absolute right-2 top-2 p-2 rounded-lg transition-all ${
                      copiedTarget === 'url'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-500 hover:bg-orange-100 hover:text-orange-600'
                    }`}
                  >
                    {copiedTarget === 'url' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                {shareResult.type === 'token' && (
                  <p className="text-xs text-gray-500 mt-2 flex items-start gap-1.5">
                    <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                    方案数据较大已启用本地口令模式，链接仅在同一浏览器/设备可用。建议同时复制下方完整口令发给好友。
                  </p>
                )}
              </div>

              <div className="p-4 bg-gray-50 border border-gray-200 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4 text-purple-500" />
                  <span className="text-sm font-medium text-gray-700">分享口令（带链接）</span>
                  <span className="ml-auto text-xs text-gray-400">可直接复制粘贴</span>
                </div>

                <div className="relative group">
                  <textarea
                    readOnly
                    value={shareText}
                    className="w-full h-36 p-3 pr-12 text-xs bg-white border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-purple-300 whitespace-pre"
                  />
                  <button
                    onClick={() => handleCopy('text')}
                    className={`absolute right-2 top-2 p-2 rounded-lg transition-all ${
                      copiedTarget === 'text'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-100 text-gray-500 hover:bg-purple-100 hover:text-purple-600'
                    }`}
                  >
                    {copiedTarget === 'text' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-400 px-1">
                <span>原始数据：{shareResult.rawLength.toLocaleString()} 字符</span>
                <span>压缩后：{shareResult.compressedLength.toLocaleString()} 字符（压缩 {compressionRatio}%）</span>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 bg-orange-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">布置元素</p>
                  <p className="text-lg font-bold text-orange-600 mt-0.5">{stallItems.length}</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">商品种类</p>
                  <p className="text-lg font-bold text-purple-600 mt-0.5">{products.length}</p>
                </div>
                <div className="p-3 bg-pink-50 rounded-xl text-center">
                  <p className="text-xs text-gray-500">模拟时长</p>
                  <p className="text-lg font-bold text-pink-600 mt-0.5">{simulationHours}h</p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-5 pb-5">
          <button
            onClick={onClose}
            className="w-full py-3 bg-gradient-to-r from-orange-500 to-pink-500 text-white font-medium rounded-xl hover:shadow-lg hover:shadow-orange-500/30 transition-all"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
}
