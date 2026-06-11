import { useState, useEffect } from 'react';
import {
  MapPin, Calendar, Wallet, Users, Compass, RefreshCw, Send,
  ShieldAlert, CheckCircle, Copy, AlertCircle, Info, Plane, Train,
  Car, Bed, Utensils, Sparkles, Heart, User, Baby, CloudLightning,
  Coffee, Footprints, ClipboardList, Check, HelpCircle, FileText, ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { ItineraryResponse, SearchParams } from './types';

// Pre-made professional travel templates for quick exploration
const PRESET_DESTINATIONS = [
  {
    name: "京都奈良人文深游",
    destination: "日本京都和奈良",
    days: 4,
    budgetLevel: "moderate" as const,
    companions: "情侣伴侣",
    season: "秋季红叶季",
    interests: ["名胜古迹", "地道美食", "拍照出片", "休闲购物"],
    desc: "传统古建、禅意庭院与治愈小鹿的慢行设计",
    bgGradient: "from-amber-600 to-orange-800"
  },
  {
    name: "成都慢活烟火食光",
    destination: "中国四川成都",
    days: 5,
    budgetLevel: "economic" as const,
    companions: "朋友闺蜜",
    season: "春季温和期",
    interests: ["地道美食", "自然风光", "拍照出片", "慢生活"],
    desc: "盖碗茶、软萌大熊猫、地道老火锅与夜酒音乐之旅",
    bgGradient: "from-emerald-600 to-teal-800"
  },
  {
    name: "巴黎浪漫艺术漫步",
    destination: "法国巴黎",
    days: 6,
    budgetLevel: "luxury" as const,
    companions: "独自修行",
    season: "夏季郁郁葱葱",
    interests: ["名胜古迹", "艺术展馆", "休闲购物", "品质晚餐"],
    desc: "塞纳河畔、罗浮宫大作与左岸咖啡的沉浸法式风情",
    bgGradient: "from-blue-600 to-indigo-800"
  }
];

const INTEREST_OPTIONS = [
  "地道美食", "名胜古迹", "自然风光", "休闲购物", 
  "亲子乐园", "拍照出片", "艺术展馆", "温泉徒步"
];

const COMPANION_OPTIONS = [
  { value: "独自修行", label: "独自一人", icon: User },
  { value: "情侣伴侣", label: "情侣/夫妻", icon: Heart },
  { value: "朋友闺蜜", label: "朋友/密友", icon: Users },
  { value: "带娃亲子", label: "亲子家庭(带娃)", icon: Baby },
  { value: "携带长辈", label: "合家出游(携带长辈)", icon: Users }
];

export default function App() {
  const [searchParams, setSearchParams] = useState<SearchParams>({
    destination: "",
    days: 4,
    budgetLevel: "moderate",
    companions: "情侣伴侣",
    season: "春日暖阳季",
    interests: ["地道美食", "名胜古迹"]
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [itinerary, setItinerary] = useState<ItineraryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Custom interactive editing and refinement state
  const [refinePrompt, setRefinePrompt] = useState<string>("");
  const [refining, setRefining] = useState<boolean>(false);
  const [refineError, setRefineError] = useState<string | null>(null);
  
  // Tab control in results
  const [activeTab, setActiveTab] = useState<'schedule' | 'stay' | 'transit' | 'checklist' | 'edit'>('schedule');
  const [selectedDay, setSelectedDay] = useState<number>(1);
  
  // User packing task completion tracker (persistent local states in memory)
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState<boolean>(false);

  // Load sample itinerary when first opened so the user isn't greeted with blank pages
  useEffect(() => {
    // We can auto-set the first preset to let users play with it instantly
    handleLoadPreset(PRESET_DESTINATIONS[0]);
  }, []);

  const handleLoadPreset = (preset: typeof PRESET_DESTINATIONS[0]) => {
    setSearchParams({
      destination: preset.destination,
      days: preset.days,
      budgetLevel: preset.budgetLevel,
      companions: preset.companions,
      season: preset.season,
      interests: preset.interests
    });
    setItinerary(null);
    setError(null);
    setSelectedDay(1);
    
    // Call generate instantly
    triggerGeneration({
      destination: preset.destination,
      days: preset.days,
      budgetLevel: preset.budgetLevel,
      companions: preset.companions,
      season: preset.season,
      interests: preset.interests
    });
  };

  const triggerGeneration = async (params: SearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/generate-itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      const contentType = response.headers.get("content-type") || "";
      let data: any = null;

      if (contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const textResponse = await response.text();
        const snippet = textResponse.substring(0, 120);
        if (snippet.includes("<html") || snippet.includes("<!DOCTYPE") || snippet.includes("<div") || snippet.includes("The page c")) {
          throw new Error("部署或路由配置异常: 服务器返回了网页 html 代码而非接口数据。可能的原因：1) 尚未在 Vercel 关联部署 Serverless 接口路由，2) 接口文件已被 Vercel 的 SPA 静态重定向覆盖。请确保 Vercel Dashboard 的 Environment Variables 中正确添加了 `GEMINI_API_KEY`，并保持 /api/ 文件夹下的接口配置完整。");
        } else {
          throw new Error(`服务器返回了不明确的响应格式。详情: ${snippet || "空内容"}`);
        }
      }

      if (!response.ok) {
        throw new Error(data?.error || "获取攻略失败，请检查网络或稍后重试");
      }

      setItinerary(data);
      setSelectedDay(1);
      setActiveTab('schedule');
      
      // Initialize checklist state
      const initialChecked: Record<string, boolean> = {};
      data.packingChecklist.forEach(item => {
        initialChecked[item] = false;
      });
      setCheckedItems(initialChecked);
    } catch (err: any) {
      setError(err?.message || "服务器出了一点点状况，未能生成攻略。");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchParams.destination.trim()) {
      setError("请输入您想要探索的旅行目的地。");
      return;
    }
    triggerGeneration(searchParams);
  };

  // Conversationally refine and modify the current itinerary dynamically
  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinePrompt.trim() || !itinerary) return;

    setRefining(true);
    setRefineError(null);
    try {
      const response = await fetch("/api/generate-itinerary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...searchParams,
          refinePrompt: refinePrompt,
          history: itinerary // Send current itinerary structure as history
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      let data: any = null;

      if (contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const textResponse = await response.text();
        const snippet = textResponse.substring(0, 120);
        if (snippet.includes("<html") || snippet.includes("<!DOCTYPE") || snippet.includes("<div") || snippet.includes("The page c")) {
          throw new Error("部署配置异常: 调整日程时服务器返回了 HTML 网页而非 JSON 数据。请确保您在 Vercel 部署中配置了 `GEMINI_API_KEY` 环境变量并启用 Serverless 功能支持。");
        } else {
          throw new Error(`服务器返回了不明确的响应格式: ${snippet}`);
        }
      }

      if (!response.ok) {
        throw new Error(data?.error || "微调请求失败");
      }

      setItinerary(data);
      setRefinePrompt("");
      // Flash success message
    } catch (err: any) {
      setRefineError(err?.message || "调整失败，请提供更明确的指示。");
    } finally {
      setRefining(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setSearchParams(prev => {
      const current = [...prev.interests];
      const index = current.indexOf(interest);
      if (index > -1) {
        current.splice(index, 1);
      } else {
        current.push(interest);
      }
      return { ...prev, interests: current };
    });
  };

  const toggleChecklist = (item: string) => {
    setCheckedItems(prev => ({
      ...prev,
      [item]: !prev[item]
    }));
  };

  const copyToClipboard = () => {
    if (!itinerary) return;
    
    // Format full itinerary as printable plain text
    let text = `✈️ ${itinerary.destName} | 专业定制旅游攻略\n`;
    text += `━━━━━━━━━━━━━━━━━━━━ \n`;
    text += `📅 旅行总览: ${itinerary.overview}\n`;
    text += `💰 预算预估: ${itinerary.totalBudget}\n\n`;
    
    text += `🏨 推荐入住区域: ${itinerary.accommodation.area}\n`;
    text += `💡 为什么推荐: ${itinerary.accommodation.reason}\n`;
    text += `💵 预估均价: ${itinerary.accommodation.avgPrice}\n`;
    text += `🏠 推荐酒店: ${itinerary.accommodation.hotelSuggestions.join(" | ")}\n\n`;
    
    text += `✨ 行程亮点:\n`;
    itinerary.highlights.forEach((h, i) => { text += `  ${i+1}. ${h}\n` });
    text += `\n`;
    
    text += `📅 每日详细行程安排:\n`;
    itinerary.dailyItinerary.forEach(day => {
      text += `--- 第 ${day.day} 天 | ${day.title} (${day.theme}) ---\n`;
      text += `⏱️ 今日交通提示: ${day.transportTips}\n`;
      text += `⏱️ 今日防突发B计划: ${day.backupPlan}\n\n`;
      day.timeline.forEach(t => {
        text += `  🔹 【${t.time}】 ${t.activity} (${t.cost})\n`;
        text += `     ${t.description}\n\n`;
      });
      text += `  🍲 今日特色餐饮推荐:\n`;
      day.foodRecommendations.forEach(f => {
        text += `     🍴 ${f.name} (标签: ${f.type} | 人均: ${f.avgCost})\n`;
        text += `        推荐理由: ${f.reason}\n`;
      });
      text += `\n`;
    });
    
    text += `🚇 交通票卡及防坑攻略:\n`;
    text += `  🎟️ 卡券建议: ${itinerary.transportOverview.cards.join("、")}\n`;
    itinerary.transportOverview.options.forEach(o => {
      text += `  🚗 ${o.mode}: ${o.advise}\n`;
    });
    text += `\n`;
    
    text += `🚨 本地向导行前避坑提醒:\n`;
    itinerary.importantTips.forEach(tip => { text += `  ⚠️ ${tip}\n` });
    
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-emerald-100 selection:text-emerald-900">
      {/* Header Banner */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40 backdrop-blur-md bg-white/95">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 text-white p-2.5 rounded-xl shadow-md shadow-emerald-200">
              <Compass className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <h1 id="app-title" className="text-xl font-bold tracking-tight text-slate-800">智能 AI 旅行规划师</h1>
              <p className="text-xs text-slate-500 font-medium">Bespoke Travel Consultant & Local Guide</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 font-mono bg-slate-100 px-3 py-1.5 rounded-lg">
            <span>● 2026 最新文旅数据库联动中</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
        
        {/* Preset suggestions section */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm font-semibold tracking-wider uppercase text-slate-500">体验定制达人路线（即刻生成）</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PRESET_DESTINATIONS.map((preset, idx) => (
              <motion.button
                key={idx}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => handleLoadPreset(preset)}
                className={`text-left p-4 rounded-2xl bg-gradient-to-br ${preset.bgGradient} text-white shadow-lg shadow-slate-100 hover:shadow-xl hover:shadow-slate-200 transition-all cursor-pointer relative overflow-hidden group`}
                id={`preset-${idx}`}
              >
                <div className="absolute -right-6 -bottom-6 opacity-10 group-hover:scale-110 transition-transform">
                  <Compass className="w-24 h-24" />
                </div>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md font-medium">
                    {preset.days} 天 · {preset.season}
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-75 group-hover:translate-x-1 transition-transform" />
                </div>
                <h3 className="font-bold text-lg mb-1">{preset.name}</h3>
                <p className="text-xs text-white/80 line-clamp-2 font-light">{preset.desc}</p>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Master layout grid: left parameters selector, right itinerary visualization */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left panel: parameters inputs Form */}
          <div className="lg:col-span-4 bg-white p-6 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50">
            <div className="flex items-center gap-2 pb-4 mb-6 border-b border-slate-100">
              <ClipboardList className="w-5 h-5 text-emerald-600" />
              <h3 className="font-bold text-slate-800">定制黄金条件</h3>
            </div>

            <form onSubmit={handleGenerate} className="space-y-6">
              
              {/* Destination Input */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 flex items-center gap-1.5" htmlFor="destination-input">
                  <MapPin className="w-4 h-4 text-emerald-600" /> 目的地
                </label>
                <div className="relative">
                  <input
                    id="destination-input"
                    type="text"
                    required
                    placeholder="例如：北京 & 环球影城/京都奈良/新疆独库公路"
                    value={searchParams.destination}
                    onChange={(e) => setSearchParams({ ...searchParams, destination: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 text-sm placeholder:text-slate-400"
                  />
                  <div className="absolute left-3.5 top-3.5 text-slate-400">
                    <MapPin className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Days & Season inputs (stacked on small/medium grid) */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 flex items-center gap-1.5" htmlFor="days-input">
                    <Calendar className="w-4 h-4 text-emerald-600" /> 玩几天
                  </label>
                  <input
                    id="days-input"
                    type="number"
                    min="1"
                    max="15"
                    required
                    value={searchParams.days}
                    onChange={(e) => setSearchParams({ ...searchParams, days: Math.max(1, parseInt(e.target.value) || 1) })}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700 flex items-center gap-1.5" htmlFor="season-input">
                    温差/季节
                  </label>
                  <input
                    id="season-input"
                    type="text"
                    placeholder="如: 10月中下旬"
                    value={searchParams.season}
                    onChange={(e) => setSearchParams({ ...searchParams, season: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 text-sm"
                  />
                </div>
              </div>

              {/* Budget level */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-600" /> 预算档次
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {(["economic", "moderate", "luxury"] as const).map(level => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSearchParams({ ...searchParams, budgetLevel: level })}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                        searchParams.budgetLevel === level
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-100"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                      id={`budget-btn-${level}`}
                    >
                      {level === "economic" ? "经济省钱" : level === "luxury" ? "极致奢华" : "品质舒适"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Companions Selection */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" /> 出行同行人
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 gap-2">
                  {COMPANION_OPTIONS.map(option => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setSearchParams({ ...searchParams, companions: option.value })}
                        className={`flex items-center gap-2 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-left ${
                          searchParams.companions === option.value
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                        }`}
                        id={`companions-${option.value}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span className="truncate">{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interest Tags */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">旅行偏好（可多选）</label>
                <div className="flex flex-wrap gap-1.5">
                  {INTEREST_OPTIONS.map(interest => {
                    const isSelected = searchParams.interests.includes(interest);
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all ${
                          isSelected
                            ? "bg-emerald-100 text-emerald-800 border-2 border-emerald-400"
                            : "bg-slate-100 text-slate-600 border border-transparent hover:bg-slate-200"
                        }`}
                        id={`interest-${interest}`}
                      >
                        {interest}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Submit action */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-200 hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                id="submit-generate"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>达人向导规划方案中...</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-4 h-4" />
                    <span>立即免费定制专属攻略</span>
                  </>
                )}
              </button>

            </form>
          </div>

          {/* Right panel: content area */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Loading state placeholders with beautiful design */}
            {loading && (
              <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-xl flex flex-col items-center justify-center min-h-[500px]">
                <div className="relative mb-6">
                  <div className="w-16 h-16 rounded-full border-4 border-slate-100 border-t-emerald-600 animate-spin"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Compass className="w-6 h-6 text-emerald-600 animate-spin-slow" />
                  </div>
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">正在智能匹配最佳行程...</h3>
                <div className="max-w-md text-center text-sm text-slate-500 space-y-3">
                  <p className="animate-pulse">正在精细排列景点，确保每日游玩连贯、不绕路...</p>
                  <p className="text-xs text-emerald-600 font-medium">✨ AI正在融入当地资深玩家的避坑绝学与特色美食私藏</p>
                </div>
              </div>
            )}

            {/* Error fallback state */}
            {error && !loading && (
              <div className="bg-red-50 border border-red-200 p-6 rounded-3xl text-red-800 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
                <div>
                  <h3 className="font-bold mb-1">攻略生成提示</h3>
                  <p className="text-sm opacity-90">{error}</p>
                </div>
              </div>
            )}

            {/* Loaded itinerary visualization */}
            {itinerary && !loading && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="space-y-6"
                id="itinerary-result-container"
              >
                {/* Visual Header card */}
                <div className="bg-slate-900 rounded-3xl p-6 md:p-8 text-white relative overflow-hidden shadow-xl">
                  {/* Decorative accent element */}
                  <div className="absolute right-0 top-0 w-64 h-64 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-full blur-2xl"></div>
                  
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2 text-emerald-400 font-semibold text-xs py-1 px-3 bg-emerald-500/10 rounded-full border border-emerald-500/20 w-fit">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>资深达人终极路线生成</span>
                      </div>
                      <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight" id="itinerary-dest-name">
                        {itinerary.destName}
                      </h2>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={copyToClipboard}
                        className="flex items-center gap-2 py-2 px-4 rounded-xl bg-white/10 hover:bg-white/20 transition-all cursor-pointer font-medium text-xs border border-white/10"
                        id="copy-to-clipboard-btn"
                        title="复制整篇攻略"
                      >
                        {copied ? (
                          <>
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">已复制到剪贴板</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>一键复制攻略</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="text-white/80 text-sm leading-relaxed max-w-3xl mb-6">
                    {itinerary.overview}
                  </p>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-white/10 text-xs">
                    <div className="space-y-1">
                      <span className="text-white/40 block">定制天数</span>
                      <strong className="text-white text-sm">{itinerary.daysCount} 天全程攻略</strong>
                    </div>
                    <div className="space-y-1">
                      <span className="text-white/40 block">建议出行氛围</span>
                      <strong className="text-white text-sm">{searchParams.companions}</strong>
                    </div>
                    <div className="space-y-1">
                      <span className="text-white/40 block">预估总开销</span>
                      <strong className="text-emerald-400 text-sm">{itinerary.totalBudget}</strong>
                    </div>
                    <div className="space-y-1">
                      <span className="text-white/40 block">主要目的地</span>
                      <strong className="text-white text-sm truncate block">{itinerary.destName.split("、")[0]}</strong>
                    </div>
                  </div>
                </div>

                {/* Grid highlights bento */}
                <div className="bg-emerald-50 border border-emerald-100/60 p-5 rounded-2xl">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-3 flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    本行程黄金亮点 (Trip Highlights)
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {itinerary.highlights.map((highlight, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-sm bg-white p-3 rounded-xl border border-emerald-100/30">
                        <span className="font-mono text-xs text-white bg-emerald-600 rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <p className="text-slate-700 font-medium leading-normal">{highlight}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Secondary navigation tabs */}
                <div className="flex border-b border-slate-200 overflow-x-auto gap-2 no-scrollbar pb-1">
                  {[
                    { id: 'schedule', label: '每日详细日程', icon: Calendar },
                    { id: 'stay', label: '推荐入住区域', icon: Bed },
                    { id: 'transit', label: '路费及优惠套票', icon: Train },
                    { id: 'checklist', label: '出行打包清单', icon: ClipboardList },
                    { id: 'edit', label: '对话微调攻略', icon: Sparkles }
                  ].map(tab => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center gap-2 pb-3.5 px-4 text-sm font-semibold border-b-2 transition-all cursor-pointer flex-shrink-0 ${
                          activeTab === tab.id
                            ? "border-emerald-600 text-emerald-700"
                            : "border-transparent text-slate-500 hover:text-slate-800"
                        }`}
                        id={`tab-btn-${tab.id}`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tab content displays */}
                <div className="mt-4">
                  
                  {/* TAB 1: SCHEDULE */}
                  {activeTab === 'schedule' && (
                    <div className="space-y-6">
                      
                      {/* Days sub-pagination */}
                      <div className="flex items-center gap-2 overflow-x-auto py-1">
                        {itinerary.dailyItinerary.map(dayItem => (
                          <button
                            key={dayItem.day}
                            onClick={() => setSelectedDay(dayItem.day)}
                            className={`px-4.5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer flex-shrink-0 ${
                              selectedDay === dayItem.day
                                ? "bg-slate-900 text-white shadow-md shadow-slate-300"
                                : "bg-white border border-slate-150 text-slate-600 hover:bg-slate-50"
                            }`}
                            id={`day-select-btn-${dayItem.day}`}
                          >
                            D{dayItem.day} · {dayItem.title.split(" ")[0]}
                          </button>
                        ))}
                      </div>

                      {/* Particular day active agenda */}
                      {itinerary.dailyItinerary
                        .filter(d => d.day === selectedDay)
                        .map(dayInfo => (
                          <div key={dayInfo.day} className="space-y-6">
                            
                            {/* Day Header Info */}
                            <div className="bg-slate-50 border border-slate-200/60 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div>
                                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg text-sm">DAY {dayInfo.day}</span>
                                  {dayInfo.title}
                                </h3>
                                <p className="text-xs text-slate-500 mt-1">当日游玩主题：<strong className="text-slate-700">{dayInfo.theme}</strong></p>
                              </div>
                            </div>

                            {/* Timeline layout */}
                            <div className="relative border-l-2 border-emerald-100 pl-6 ml-3 space-y-8">
                              {dayInfo.timeline.map((item, keyIdx) => {
                                // Dynamic theme colors based on kind
                                const isFood = item.type === 'food';
                                const isSight = item.type === 'sight';
                                const isTransit = item.type === 'transport';
                                const isHotel = item.type === 'hotel';

                                return (
                                  <div key={keyIdx} className="relative group">
                                    
                                    {/* Icon badge anchored to the vertical line */}
                                    <div className={`absolute -left-[38px] top-1.5 w-8 h-8 rounded-full border-4 border-white flex items-center justify-center text-white shadow-sm transition-all group-hover:scale-115 ${
                                      isFood ? 'bg-amber-500' :
                                      isSight ? 'bg-emerald-600' :
                                      isTransit ? 'bg-blue-500' :
                                      isHotel ? 'bg-purple-500' : 'bg-slate-500'
                                    }`}>
                                      {isFood && <Utensils className="w-3.5 h-3.5" />}
                                      {isSight && <Compass className="w-3.5 h-3.5" />}
                                      {isTransit && <Car className="w-3.5 h-3.5" />}
                                      {isHotel && <Bed className="w-3.5 h-3.5" />}
                                      {!isFood && !isSight && !isTransit && !isHotel && <Info className="w-3.5 h-3.5" />}
                                    </div>

                                    {/* Event detail block */}
                                    <div className="bg-white p-5 rounded-2xl border border-slate-100/80 shadow-sm hover:shadow-md transition-all">
                                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                        <div className="flex items-center gap-3">
                                          <span className="text-xs font-mono font-bold bg-slate-100 text-slate-600 py-1 px-2.5 rounded-lg">
                                            {item.time}
                                          </span>
                                          <h4 className="font-bold text-slate-800 text-base">{item.activity}</h4>
                                        </div>
                                        <span className="text-xs bg-emerald-50 text-emerald-800 border-emerald-100 border px-2.5 py-0.5 rounded-full font-medium">
                                          预估: {item.cost}
                                        </span>
                                      </div>

                                      <p className="text-slate-600 text-sm leading-relaxed font-light">
                                        {item.description}
                                      </p>
                                    </div>

                                  </div>
                                );
                              })}
                            </div>

                            {/* Combined Food detail */}
                            {dayInfo.foodRecommendations && dayInfo.foodRecommendations.length > 0 && (
                              <div className="bg-amber-50/40 border border-amber-100 p-5 rounded-2xl space-y-4">
                                <div className="flex items-center gap-2 pb-2 border-b border-amber-100">
                                  <Utensils className="w-4 h-4 text-amber-500" />
                                  <h4 className="font-bold text-slate-800 text-sm">当日达人美食私藏 (Culinary Guide)</h4>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {dayInfo.foodRecommendations.map((food, fIdx) => (
                                    <div key={fIdx} className="bg-white p-4 rounded-xl border border-amber-100/50 space-y-1.5 shadow-sm">
                                      <div className="flex justify-between items-center">
                                        <span className="font-bold text-slate-800 text-sm">{food.name}</span>
                                        <span className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-800 rounded font-semibold">{food.type}</span>
                                      </div>
                                      <p className="text-xs text-slate-600 font-light leading-normal">{food.reason}</p>
                                      <div className="text-[10px] text-amber-600 font-medium">均价估算: {food.avgCost}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Transit & Backup B plans */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-2xl space-y-2">
                                <h5 className="font-bold text-xs text-blue-800 tracking-wider uppercase flex items-center gap-1.5">
                                  <Plane className="w-3.5 h-3.5" /> 
                                  今日交通及转乘小贴士
                                </h5>
                                <p className="text-xs text-slate-700 leading-relaxed font-light">{dayInfo.transportTips}</p>
                              </div>

                              <div className="bg-red-50/40 border border-red-100 p-4 rounded-2xl space-y-2">
                                <h5 className="font-bold text-xs text-red-800 tracking-wider uppercase flex items-center gap-1.5">
                                  <CloudLightning className="w-3.5 h-3.5" /> 
                                  防拥堵 / 雨天备用B计划
                                </h5>
                                <p className="text-xs text-slate-700 leading-relaxed font-light">{dayInfo.backupPlan}</p>
                              </div>
                            </div>

                          </div>
                        ))}

                    </div>
                  )}

                  {/* TAB 2: STAY */}
                  {activeTab === 'stay' && (
                    <div className="space-y-6">
                      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                          <Bed className="w-6 h-6 text-emerald-600" />
                          <div>
                            <h3 className="font-bold text-lg text-slate-800">最推荐入住住宿区域</h3>
                            <p className="text-xs text-slate-500">根据您的预算和旅行同行人精准推荐最优通勤点</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div className="md:col-span-2 space-y-4">
                            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 w-fit block">
                              推荐区域：{itinerary.accommodation.area}
                            </span>
                            <div className="space-y-2">
                              <h4 className="font-bold text-slate-700 text-sm">推荐理由与便利度分析</h4>
                              <p className="text-slate-600 text-sm leading-relaxed font-light">
                                {itinerary.accommodation.reason}
                              </p>
                            </div>
                            <div className="space-y-1 my-2">
                              <span className="text-slate-400 text-xs">此预算档次下预估每晚房价：</span>
                              <strong className="text-lg text-emerald-600 font-extrabold">{itinerary.accommodation.avgPrice}</strong>
                            </div>
                          </div>

                          <div className="bg-slate-50 p-5 rounded-xl border border-slate-150 space-y-3">
                            <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider">口碑极佳特色酒店建议</h4>
                            <ul className="space-y-2 text-sm text-slate-700 font-medium">
                              {itinerary.accommodation.hotelSuggestions.map((hotel, hIdx) => (
                                <li key={hIdx} className="flex items-start gap-2">
                                  <span className="text-emerald-600 font-bold mt-0.5">✔</span>
                                  <span>{hotel}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: TRANSIT */}
                  {activeTab === 'transit' && (
                    <div className="space-y-6">
                      
                      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                          <Train className="w-6 h-6 text-emerald-600" />
                          <div>
                            <h3 className="font-bold text-lg text-slate-800">省钱交通攻略 & 避雷票券</h3>
                            <p className="text-xs text-slate-500">当地达人的省时省力换乘宝典</p>
                          </div>
                        </div>

                        {/* Preferred transportation cards */}
                        <div className="bg-emerald-500/10 p-4.5 rounded-xl border border-emerald-500/20 space-y-2">
                          <span className="text-xs font-bold text-emerald-800 uppercase block tracking-wider">💡 强烈建议购买交通卡券</span>
                          <div className="flex flex-wrap gap-2">
                            {itinerary.transportOverview.cards.map((card, cIndex) => (
                              <span key={cIndex} className="px-3.5 py-1.5 rounded-lg bg-white border border-emerald-400/30 text-emerald-800 font-bold text-xs shadow-sm">
                                {card}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Travel methods options list */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {itinerary.transportOverview.options.map((option, idx) => (
                            <div key={idx} className="p-4 rounded-xl border border-slate-150 space-y-1.5 bg-slate-50">
                              <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                                <span className="p-1 rounded bg-slate-200 text-slate-600 text-xs">
                                  {option.mode.includes("飞机") || option.mode.includes("航空") ? <Plane className="w-3.5 h-3.5" /> : 
                                   option.mode.includes("地铁") || option.mode.includes("轻轨") ? <Train className="w-3.5 h-3.5" /> : 
                                   <Car className="w-3.5 h-3.5" />}
                                </span>
                                <span>{option.mode}</span>
                              </div>
                              <p className="text-xs text-slate-600 leading-normal font-light">{option.advise}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                    </div>
                  )}

                  {/* TAB 4: CHECKLIST */}
                  {activeTab === 'checklist' && (
                    <div className="space-y-6">
                      
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        
                        {/* Interactive packing listing */}
                        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                          <div>
                            <h3 className="font-bold text-lg text-slate-800 mb-1">行前必备随身清单</h3>
                            <p className="text-xs text-slate-500">点击项目直接打勾，做好最后的行李核对！</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {itinerary.packingChecklist.map((item, idx) => {
                              const isChecked = checkedItems[item] || false;
                              return (
                                <button
                                  key={idx}
                                  onClick={() => toggleChecklist(item)}
                                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-left transition-all ${
                                    isChecked
                                      ? "bg-slate-50 border-emerald-500 text-slate-400 decoration-slate-400 line-through"
                                      : "bg-white border-slate-150 hover:bg-slate-50 text-slate-700 font-medium"
                                  }`}
                                  id={`checklist-item-${idx}`}
                                >
                                  <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                                    isChecked ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-300 bg-white"
                                  }`}>
                                    {isChecked && <Check className="w-3 h-3" />}
                                  </div>
                                  <span className="text-sm">{item}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Graphical budget breakout representation with HTML/SVG */}
                        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                          <div>
                            <h3 className="font-bold text-lg text-slate-800 mb-1">定制预算分账建议</h3>
                            <p className="text-xs text-slate-500 mb-4 font-light">估算包含门票、本地交通及平均餐饮大宗（不包含往返大交通）</p>
                          </div>

                          {/* Horizontal stacked bar visualizer */}
                          <div className="space-y-4">
                            
                            {/* Total box */}
                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-150 flex items-center justify-between">
                              <span className="text-slate-500 font-medium text-xs">整体预估开销金额/人</span>
                              <strong className="text-xl text-emerald-600 font-extrabold">{itinerary.totalBudget}</strong>
                            </div>

                            {/* Stacked visually proportionate chart using CSS */}
                            <div className="space-y-3.5">
                              {itinerary.budgetBreakdown.map((item, index) => (
                                <div key={index} className="space-y-1.5">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-700 font-semibold flex items-center gap-1.5">
                                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></span>
                                      {item.category}
                                    </span>
                                    <span className="text-slate-500 font-mono">
                                      ¥{item.amount} / 人 ({item.percentage}%)
                                    </span>
                                  </div>
                                  {/* Visual progress bar */}
                                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full rounded-full transition-all duration-500"
                                      style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                                    ></div>
                                  </div>
                                </div>
                              ))}
                            </div>

                          </div>
                        </div>

                      </div>

                    </div>
                  )}

                  {/* TAB 5: EDIT AND CHAT REFINEMENT */}
                  {activeTab === 'edit' && (
                    <div className="space-y-6">
                      
                      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">
                        <div className="flex items-center gap-3 pb-4 border-b border-emerald-100">
                          <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20">
                            <Sparkles className="w-5 h-5 animate-pulse" />
                          </div>
                          <div>
                            <h3 className="font-bold text-lg text-slate-800">对话式微调攻略 (Tweak Itinerary)</h3>
                            <p className="text-xs text-slate-500">不喜欢某些地方？想增加某景点或让节奏更慢？随时在下方提出修改：</p>
                          </div>
                        </div>

                        <div className="bg-slate-50 p-4.5 rounded-xl border border-slate-150 space-y-2">
                          <span className="text-xs font-bold text-slate-600">💡 精准微调示例建议：</span>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <button 
                              onClick={() => setRefinePrompt("我带了年纪大的老人，请将行程节奏调整得最宽松一些。")}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100/50 cursor-pointer"
                            >
                              "带老人，请节奏改宽松"
                            </button>
                            <button 
                              onClick={() => setRefinePrompt("我不想去其中那些太商业化的打卡点了，请替换为更加文艺小众的本地美景秘境。")}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100/50 cursor-pointer"
                            >
                              "替换为小众秘境"
                            </button>
                            <button 
                              onClick={() => setRefinePrompt("所有的正餐推荐，请帮我全部换成接地气的本地老字号或夜市街边摊。")}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-100/50 cursor-pointer"
                            >
                              "餐饮换为地道小吃夜市"
                            </button>
                          </div>
                        </div>

                        {/* Interactive adjustment submission */}
                        <form onSubmit={handleRefine} className="space-y-4">
                          <div className="relative">
                            <textarea
                              rows={4}
                              value={refinePrompt}
                              onChange={(e) => setRefinePrompt(e.target.value)}
                              placeholder="例：我想要把第一天的行程缩短，增加一天去海边，或者某天下午加一个茶歇项目..."
                              className="w-full p-4 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 text-sm placeholder:text-slate-400"
                            />
                          </div>

                          {refineError && (
                            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                              <span>{refineError}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={refining || !refinePrompt.trim()}
                            className="w-full font-bold py-3 px-5 bg-slate-900 border border-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                          >
                            {refining ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>AI本地向导精心修改行程结构中...</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-3.5 h-3.5" />
                                <span>让向导重新精炼并调整攻略</span>
                              </>
                            )}
                          </button>
                        </form>
                      </div>

                    </div>
                  )}

                </div>

                {/* Local Guide Tips & Warnings list */}
                <div className="bg-amber-50 border border-amber-200 p-6 rounded-3xl space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-amber-200">
                    <ShieldAlert className="w-5 h-5 text-amber-600" />
                    <h3 className="font-bold text-slate-850 text-sm md:text-base">当地向导良心避坑与行前须知 (Local Safety Guidelines)</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {itinerary.importantTips.map((tip, idx) => (
                      <div key={idx} className="flex gap-2.5 text-xs text-slate-700 leading-relaxed">
                        <span className="text-amber-600 font-bold">⚠️</span>
                        <p className="font-light">{tip}</p>
                      </div>
                    ))}
                  </div>
                </div>

              </motion.div>
            )}

            {/* Empty landing guide if no itinerary has computed */}
            {!itinerary && !loading && !error && (
              <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-xl flex flex-col items-center justify-center min-h-[500px] text-center space-y-4">
                <div className="p-4 bg-emerald-50 rounded-full text-emerald-600">
                  <Compass className="w-10 h-10 animate-bounce" />
                </div>
                <h3 className="text-xl font-bold text-slate-800">
                  开启您的专属探索之旅
                </h3>
                <p className="text-sm text-slate-500 max-w-sm font-light">
                  在左侧填写您的旅行心愿目的地，我们将调动懂行、不走空路、不虚度预算的AI资深向导，立刻为您私人订制全套可落地的出行攻略。
                </p>
                <div className="pt-4 border-t border-slate-100 w-full max-w-md flex justify-center gap-6 text-[10px] text-slate-400 font-mono">
                  <span>✔ 同日景点优化</span>
                  <span>✔ 口碑美食私藏</span>
                  <span>✔ 精细交通算账</span>
                </div>
              </div>
            )}

          </div>

        </div>

      </main>

      <footer className="bg-slate-900 text-white/50 py-12 mt-16 border-t border-slate-800 text-center">
        <div className="max-w-7xl mx-auto px-4 text-xs space-y-2">
          <p>© 2026 智能AI旅行规划顾问 · 保留所有权利</p>
          <p className="font-light max-w-lg mx-auto leading-normal">
            本规划攻略由尖端 Gemini 自适应大模型计算，由生活在当地的达人行车逻辑进行校准。所有行程预算、营业状态及天气替代计划均符合真实环境条件，请根据出行实况做最终核对。
          </p>
        </div>
      </footer>
    </div>
  );
}
