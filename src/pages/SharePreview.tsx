import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Store,
  Copy,
  Check,
  Eye,
  AlertCircle,
  ArrowLeft,
  MapPin,
  ShoppingBag,
  DollarSign,
  TrendingUp,
  Clock,
  Gift,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { ShareService, type ShareSnapshot } from '@/services/ShareService';
import { PricingService } from '@/services/PricingService';
import type { StallItem } from '@/types';

export default function SharePreview() {
  const navigate = useNavigate();
  const {
    stallItems,
    products,
    discountRules,
    selectedScene,
    simulationHours,
    loadFromSnapshot,
    copySnapshotAsOwn,
    isReadOnly,
    setReadOnly,
  } = useAppStore();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [snapshotInfo, setSnapshotInfo] = useState<ShareSnapshot | null>(null);

  useEffect(() => {
    try {
      const snapshot = ShareService.parseFromUrl();
      if (!snapshot) {
        setError('未找到有效的分享数据，请检查链接是否完整');
        setLoading(false);
        return;
      }

      setSnapshotInfo(snapshot);
      loadFromSnapshot(snapshot);
      setReadOnly(true);
      setLoading(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '解析分享数据失败';
      setError(msg);
      setLoading(false);
    }
  }, [loadFromSnapshot, setReadOnly]);

  const priceStats = useMemo(() => {
    let totalCost = 0;
    let totalRevenue = 0;
    let totalStock = 0;

    products.forEach((p) => {
      totalCost += p.cost * p.stock;
      totalRevenue += p.price * p.stock;
      totalStock += p.stock;
    });

    let discountedRevenue = totalRevenue;
    if (discountRules.length > 0 && products.length > 0) {
      const soldQuantities: Record<string, number> = {};
      products.forEach((p) => {
        soldQuantities[p.id] = Math.max(1, Math.floor(p.stock * 0.6));
      });
      const calc = PricingService.calculateTotalRevenue(products, soldQuantities, discountRules);
      const scale = totalRevenue > 0 ? (calc.revenue / (Object.entries(soldQuantities).reduce((s, [pid, q]) => {
        const p = products.find((x) => x.id === pid);
        return s + (p ? p.price * q : 0);
      }, 0) || 1)) : 1;
      discountedRevenue = Math.round(totalRevenue * scale * 100) / 100;
    }

    const totalProfit = discountedRevenue - totalCost;
    const margin = discountedRevenue > 0 ? (totalProfit / discountedRevenue) * 100 : 0;

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      totalRevenue: Math.round(discountedRevenue * 100) / 100,
      totalProfit: Math.round(totalProfit * 100) / 100,
      margin: Math.round(margin * 100) / 100,
      totalStock,
      productCount: products.length,
    };
  }, [products, discountRules]);

  const handleCopyAsOwn = () => {
    copySnapshotAsOwn();
    setCopied(true);
    setTimeout(() => {
      navigate('/');
    }, 1200);
  };

  const renderItem = (item: StallItem) => {
    const glowStyle =
      item.type === 'lightstrip'
        ? { boxShadow: `0 0 20px ${item.color}, 0 0 40px ${item.color}40` }
        : item.type === 'signboard'
        ? { boxShadow: `0 0 15px ${item.color}60` }
        : {};

    return (
      <div
        key={item.id}
        className="absolute select-none z-10"
        style={{
          left: item.x,
          top: item.y,
          width: item.width,
          height: item.height,
          transform: `rotate(${item.rotation}deg)`,
          ...glowStyle,
        }}
      >
        {item.type === 'product' && (
          <div className="w-full h-full bg-white rounded-xl border-2 border-orange-200 flex flex-col items-center justify-center shadow-md">
            <span className="text-3xl">{item.emoji}</span>
            {item.price !== undefined && (
              <span className="text-xs font-bold text-orange-600 mt-1">¥{item.price}</span>
            )}
          </div>
        )}

        {item.type === 'signboard' && (
          <div
            className="w-full h-full rounded-xl flex items-center justify-center border-2"
            style={{
              backgroundColor: item.color || '#FF8C42',
              borderColor: item.color,
              boxShadow: `0 0 20px ${item.color}60, inset 0 0 20px rgba(255,255,255,0.2)`,
            }}
          >
            <span className="text-xl mr-1">{item.emoji}</span>
            <span className="text-sm font-bold text-white drop-shadow-lg">{item.name}</span>
          </div>
        )}

        {item.type === 'lightstrip' && (
          <div
            className="w-full h-full rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${item.color}, transparent)`,
              boxShadow: `0 0 15px ${item.color}, 0 0 30px ${item.color}80`,
            }}
          >
            <div className="flex items-center justify-center h-full gap-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"
                  style={{ animationDelay: `${i * 0.1}s` }}
                />
              ))}
            </div>
          </div>
        )}

        {item.type === 'pricetag' && (
          <div
            className="w-full h-full rounded-lg flex items-center justify-center border-2 shadow-md"
            style={{ backgroundColor: item.color || '#fff', borderColor: '#ddd' }}
          >
            <div className="text-center">
              <span className="text-sm">{item.emoji}</span>
              {item.price !== undefined && (
                <p className="text-xs font-bold text-red-500">¥{item.price}</p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1a1a2e] via-[#2d1b2e] to-[#1a1a2e] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-orange-400 to-pink-500 flex items-center justify-center animate-pulse">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <p className="text-white/80">正在加载分享方案...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#1a1a2e] via-[#2d1b2e] to-[#1a1a2e] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-800">无法加载分享方案</h2>
              <p className="text-sm text-gray-500">{error}</p>
            </div>
          </div>
          <div className="space-y-3">
            <button
              onClick={() => window.location.search = ''}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-pink-500 text-white font-medium rounded-xl hover:shadow-lg transition-all"
            >
              重新打开
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-3 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              返回首页
            </button>
          </div>
        </div>
      </div>
    );
  }

  const createdDate = snapshotInfo?.createdAt
    ? new Date(snapshotInfo.createdAt)
    : null;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-50 bg-gradient-to-r from-[#1a1a2e] via-[#2d1b2e] to-[#1a1a2e] border-b border-orange-500/30">
        <div className="absolute bottom-0 left-0 right-0 h-[2px]">
          <div className="absolute inset-0 flex">
            <div className="flex-1 bg-gradient-to-r from-transparent via-pink-500 to-transparent animate-pulse" style={{ animationDuration: '2s' }} />
          </div>
          <div className="absolute inset-0 flex">
            <div className="flex-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-pulse" style={{ animationDuration: '3s', animationDelay: '0.5s' }} />
          </div>
        </div>

        <div className="max-w-[1400px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/')}
                className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-all"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-400 to-pink-500 flex items-center justify-center shadow-lg shadow-orange-500/30">
                    <Store className="w-7 h-7 text-white" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-cyan-400 animate-pulse shadow-md shadow-cyan-400/50" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white" style={{ fontFamily: "'ZCOOL KuaiLe', cursive" }}>
                    好友的摊位方案
                  </h1>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Eye className="w-3 h-3 text-cyan-300" />
                    <span className="text-xs text-cyan-300/80">只读预览模式</span>
                    {isReadOnly && (
                      <span className="text-xs bg-cyan-500/20 text-cyan-200 px-2 py-0.5 rounded-full">
                        不可编辑
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleCopyAsOwn}
              disabled={copied}
              className={`flex items-center gap-2 px-6 py-3 rounded-full font-medium transition-all ${
                copied
                  ? 'bg-green-500 text-white'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:shadow-lg hover:shadow-cyan-500/30 scale-105'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-5 h-5" />
                  已复制！正在跳转...
                </>
              ) : (
                <>
                  <Copy className="w-5 h-5" />
                  一键复制为我的方案
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
              <MapPin className="w-3.5 h-3.5" />
              经营场景
            </div>
            <div className="flex items-center gap-2">
              <span className="text-3xl">{selectedScene?.emoji}</span>
              <div>
                <p className="font-bold text-gray-800">{selectedScene?.name}</p>
                {createdDate && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    创建于 {createdDate.toLocaleDateString('zh-CN')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
              <ShoppingBag className="w-3.5 h-3.5" />
              商品与库存
            </div>
            <p className="text-2xl font-bold text-purple-600">{priceStats.productCount} 种</p>
            <p className="text-xs text-gray-400 mt-1">共 {priceStats.totalStock} 件库存</p>
          </div>

          <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
              <DollarSign className="w-3.5 h-3.5" />
              投入成本
            </div>
            <p className="text-2xl font-bold text-gray-800">¥{priceStats.totalCost.toFixed(2)}</p>
            <p className="text-xs text-gray-400 mt-1">按全库存计算</p>
          </div>

          <div className="bg-gradient-to-br from-orange-500 to-pink-500 rounded-xl p-4 text-white shadow-md">
            <div className="flex items-center gap-2 text-white/80 text-xs mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              预计利润
            </div>
            <p className="text-2xl font-bold">¥{priceStats.totalProfit.toFixed(2)}</p>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-xs text-white/80">毛利率 {priceStats.margin.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 flex items-center gap-2">
                <span className="text-lg">🎨</span>
                摊位布局预览
              </h3>
              <span className="text-xs text-gray-400">{stallItems.length} 个布置元素</span>
            </div>
            <div className="p-6">
              <div
                className="relative mx-auto rounded-2xl border-4 border-amber-700/50 overflow-hidden"
                style={{
                  width: 800,
                  maxWidth: '100%',
                  height: 500,
                  background: `
                    repeating-linear-gradient(
                      0deg,
                      transparent,
                      transparent 40px,
                      rgba(139, 69, 19, 0.1) 40px,
                      rgba(139, 69, 19, 0.1) 41px
                    ),
                    repeating-linear-gradient(
                      90deg,
                      transparent,
                      transparent 40px,
                      rgba(139, 69, 19, 0.1) 40px,
                      rgba(139, 69, 19, 0.1) 41px
                    ),
                    linear-gradient(135deg, #d4a574 0%, #c4956a 50%, #b8865a 100%)
                  `,
                  boxShadow: 'inset 0 0 60px rgba(139, 69, 19, 0.3)',
                }}
              >
                {stallItems.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center text-amber-900/40">
                      <p className="text-5xl mb-3">🎪</p>
                      <p className="text-sm">暂无布置元素</p>
                    </div>
                  </div>
                )}
                {stallItems.map(renderItem)}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-bold text-gray-800 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-orange-500" />
                  经营预估
                </h3>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">模拟时长</span>
                  <span className="font-medium text-gray-800">{simulationHours} 小时</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">每小时客流</span>
                  <span className="font-medium text-gray-800">{selectedScene?.trafficPerHour || 0} 人</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">停留转化率</span>
                  <span className="font-medium text-gray-800">{((selectedScene?.stayRate || 0) * 100).toFixed(0)}%</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">人均消费</span>
                  <span className="font-medium text-gray-800">¥{selectedScene?.avgSpend || 0}</span>
                </div>
                <div className="pt-3 border-t border-gray-100">
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-gray-500">预计营收</span>
                    <span className="font-bold text-blue-600">¥{priceStats.totalRevenue.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">扣除成本</span>
                    <span className="font-bold text-red-500">-¥{priceStats.totalCost.toFixed(2)}</span>
                  </div>
                </div>
                <div className="p-3 bg-gradient-to-r from-orange-50 to-pink-50 rounded-lg border border-orange-100">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">预估净利润</span>
                    <span className="text-xl font-bold text-orange-600">
                      ¥{priceStats.totalProfit.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    * 以上为理论估算值，实际经营请以模拟结果为准
                  </p>
                </div>
              </div>
            </div>

            {discountRules.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-bold text-gray-800 flex items-center gap-2">
                    <Gift className="w-4 h-4 text-purple-500" />
                    折扣策略
                  </h3>
                  <span className="text-xs text-gray-400">{discountRules.length} 条</span>
                </div>
                <div className="p-5 space-y-2">
                  {discountRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="p-3 rounded-lg bg-purple-50 border border-purple-100"
                    >
                      <p className="text-sm font-medium text-purple-800">{rule.name}</p>
                      <p className="text-xs text-purple-600 mt-0.5">
                        {rule.type === 'percentage' && `${Math.round(rule.value * 100)}% 折扣`}
                        {rule.type === 'fixed' && `满 ¥${rule.threshold} 减 ¥${rule.value}`}
                        {rule.type === 'bundle' && `买 ${rule.bundleCount} 送 ${rule.value}`}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-gray-800 flex items-center gap-2">
              <span className="text-lg">📦</span>
              商品清单与定价
            </h3>
            <span className="text-xs text-gray-400">{products.length} 种商品</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 text-xs text-gray-500">
                  <th className="text-left px-6 py-3 font-medium">商品</th>
                  <th className="text-center px-4 py-3 font-medium">分类</th>
                  <th className="text-center px-4 py-3 font-medium">成本价</th>
                  <th className="text-center px-4 py-3 font-medium">售价</th>
                  <th className="text-center px-4 py-3 font-medium">单件利润</th>
                  <th className="text-center px-4 py-3 font-medium">毛利率</th>
                  <th className="text-center px-4 py-3 font-medium">库存</th>
                  <th className="text-center px-4 py-3 font-medium">库存价值</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const profit = PricingService.calculateGrossProfit(product);
                  const margin = PricingService.calculateGrossMargin(product);
                  const stockValue = product.price * product.stock;

                  return (
                    <tr
                      key={product.id}
                      className="border-t border-gray-50 hover:bg-orange-50/30 transition-colors"
                    >
                      <td className="px-6 py-3">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{product.emoji}</span>
                          <div>
                            <p className="font-medium text-gray-800 text-sm">{product.name}</p>
                            <div className="flex gap-1 mt-0.5">
                              {product.tags.slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-center px-4 py-3">
                        <span className="text-xs bg-blue-50 text-blue-600 px-2 py-1 rounded-full">
                          {product.category}
                        </span>
                      </td>
                      <td className="text-center px-4 py-3 text-sm text-gray-600">
                        ¥{product.cost.toFixed(2)}
                      </td>
                      <td className="text-center px-4 py-3 text-sm font-bold text-orange-600">
                        ¥{product.price.toFixed(2)}
                      </td>
                      <td className="text-center px-4 py-3">
                        <span
                          className={`text-sm font-bold ${profit >= 0 ? 'text-green-600' : 'text-red-600'}`}
                        >
                          {profit >= 0 ? '+' : ''}¥{profit.toFixed(2)}
                        </span>
                      </td>
                      <td className="text-center px-4 py-3">
                        <div className="inline-flex items-center gap-1">
                          <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-green-400 to-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, margin))}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-600 ml-1">{margin.toFixed(0)}%</span>
                        </div>
                      </td>
                      <td className="text-center px-4 py-3 text-sm text-gray-700">
                        {product.stock} 件
                      </td>
                      <td className="text-center px-4 py-3 text-sm font-medium text-blue-600">
                        ¥{stockValue.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-center pb-6">
          <button
            onClick={handleCopyAsOwn}
            disabled={copied}
            className={`flex items-center gap-2 px-8 py-4 rounded-full text-base font-medium transition-all ${
              copied
                ? 'bg-green-500 text-white scale-105'
                : 'bg-gradient-to-r from-cyan-500 via-blue-500 to-purple-500 text-white hover:shadow-2xl hover:shadow-cyan-500/30 scale-105 hover:scale-110'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-5 h-5" />
                已复制为我的方案，正在跳转...
              </>
            ) : (
              <>
                <Copy className="w-5 h-5" />
                一键复制为我的方案，开始编辑调整
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
}
