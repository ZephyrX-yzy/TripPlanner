import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini SDK with User-Agent telemetry header
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("Warning: GEMINI_API_KEY environment variable is not set. API calls will fail.");
}

const ai = new GoogleGenAI({
  apiKey: apiKey || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// JSON Schema definition for Google GenAI structured output
const itinerarySchema = {
  type: Type.OBJECT,
  properties: {
    destName: { type: Type.STRING, description: "旅行目的地名称，如果是多个目的地可以连写，如：京都和奈良" },
    overview: { type: Type.STRING, description: "旅行总体概述、目的地气质特色以及该方案的设计核心理念" },
    daysCount: { type: Type.INTEGER, description: "旅行的总天数" },
    totalBudget: { type: Type.STRING, description: "该方案的估计总预算（如：4500元 / 人）" },
    accommodation: {
      type: Type.OBJECT,
      description: "强烈推荐的入住住宿区域攻略",
      properties: {
        area: { type: Type.STRING, description: "最推荐的住宿区域名称" },
        reason: { type: Type.STRING, description: "推荐该区域的理由，位置便利性及交通优势描述" },
        avgPrice: { type: Type.STRING, description: "该档次下大概的酒店价格区间（每晚）" },
        hotelSuggestions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2-3个推荐的具体口碑特色酒店或民宿名称"
        }
      },
      required: ["area", "reason", "avgPrice", "hotelSuggestions"]
    },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "本次定制行程的3-4个最大特色亮点"
    },
    dailyItinerary: {
      type: Type.ARRAY,
      description: "每日游玩时间行程表的详细规划，天数长度必须严格和用户要求的 daysCount 保持一致",
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.INTEGER, description: "天数序号，如 1, 2, 3" },
          title: { type: Type.STRING, description: "这一天的标题，突出该日核心游玩区域" },
          theme: { type: Type.STRING, description: "这一天的游玩主题，如历史漫步、自然风景、休闲购物" },
          timeline: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING, description: "具体时间段或推荐时间（如：09:00 - 11:30）" },
                activity: { type: Type.STRING, description: "景点或活动名称" },
                description: { type: Type.STRING, description: "深度游玩攻略：不要抄百科，写出本地人才知道的推荐玩法、拍照点、或者细节特色，字数适中，干货满满" },
                type: { type: Type.STRING, description: "活动类型，必须是 'sight'(景点), 'food'(美食), 'transport'(交通), 'hotel'(酒店), 'other'(其他) 之一" },
                cost: { type: Type.STRING, description: "该项大约预计费用，如免费、30元门票、50-100元等" }
              },
              required: ["time", "activity", "description", "type", "cost"]
            }
          },
          foodRecommendations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "推荐餐厅名或经典小吃名" },
                type: { type: Type.STRING, description: "美食标签类型，如：当地小吃、百年老店、经典甜品" },
                reason: { type: Type.STRING, description: "为什么推荐这里？必点菜品或者不可错过的美食体验是什么？" },
                avgCost: { type: Type.STRING, description: "人均消费水平" }
              },
              required: ["name", "type", "reason", "avgCost"]
            }
          },
          transportTips: { type: Type.STRING, description: "当日的行车或换乘小贴士，怎么转车、搭地铁最方便，避免迷路" },
          backupPlan: { type: Type.STRING, description: "当日突发恶劣天气、拥堵或未预约上的B计划/室内替代方案，务必要切合实际" }
        },
        required: ["day", "title", "theme", "timeline", "foodRecommendations", "transportTips", "backupPlan"]
      }
    },
    transportOverview: {
      type: Type.OBJECT,
      properties: {
        options: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mode: { type: Type.STRING, description: "交通方式，如机场大巴、地铁、包车、公交/轻轨" },
              advise: { type: Type.STRING, description: "省钱、省时、避堵的搭乘和衔接建议" }
            },
            required: ["mode", "advise"]
          }
        },
        cards: { type: Type.ARRAY, items: { type: Type.STRING }, description: "建议购买的当地交通卡或优惠套票，如：一日乘车券、大阪周游卡" }
      },
      required: ["options", "cards"]
    },
    budgetBreakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING, description: "预算类别，如：交通费、餐饮费、景点门票、住宿、大交通、购物预留" },
          amount: { type: Type.INTEGER, description: "预计金额数值（单位元/人），必须是单纯的整数数字" },
          percentage: { type: Type.INTEGER, description: "占比数值（如 30）" },
          color: { type: Type.STRING, description: "建议的色值，如 '#10B981'(绿色), '#3B82F6'(蓝色), '#F59E0B'(黄色), '#EF4444'(红色), '#8B5CF6'(紫色)" }
        },
        required: ["category", "amount", "percentage", "color"]
      }
    },
    packingChecklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "根据目的地气候和行程特点生成的必备携带物品清单，如：雨伞、防晒霜、转换插头、舒适徒步鞋等"
    },
    importantTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "当地必看注意事项：风俗禁忌、景点排队避坑、防骗技巧、如何省钱、最佳出行常识等，字字珠玑，干货优先"
    }
  },
  required: [
    "destName",
    "overview",
    "daysCount",
    "totalBudget",
    "accommodation",
    "highlights",
    "dailyItinerary",
    "transportOverview",
    "budgetBreakdown",
    "packingChecklist",
    "importantTips"
  ]
};

// Helper function to call the Gemini API with automatic model fallbacks and exponential backoff retries.
// This is specially designed to solve high demand spikes and rate limit errors (like HTTP 429 and 503).
async function generateItineraryData(prompt: string): Promise<string> {
  const modelsToTry = [
    "gemini-3.1-flash-lite", // First priority fallback because gemini-3.5-flash shares the tight daily 20-request Free tier quota with gemini-flash-latest
    "gemini-3.5-flash",
    "gemini-flash-latest"
  ];

  let lastError: any = null;

  for (const model of modelsToTry) {
    let delay = 1000; // starts with a 1-second delay
    const maxRetries = 3;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[Gemini SDK] Initializing generateContent request on model: ${model} (attempt ${attempt}/${maxRetries})...`);
        const response = await ai.models.generateContent({
          model: model,
          contents: prompt,
          config: {
            systemInstruction: "你是一个专业的定制旅游规划顾问 and 本地自由行向导，永远输出严谨的、实用的、毫无废话的高质量旅游路线、交通和防坑建议。必须使用中文返回，并严格符合请求的 JSON 架构 schema 格式。",
            responseMimeType: "application/json",
            responseSchema: itinerarySchema,
            temperature: 0.7,
          }
        });

        if (response && response.text) {
          console.log(`[Gemini SDK] Success using model: ${model} at attempt ${attempt}`);
          return response.text;
        }

        throw new Error("模型返回的文本为空。");
      } catch (err: any) {
        lastError = err;
        const errorMessage = String(err?.message || "").toLowerCase();
        console.warn(`[Gemini SDK] Model ${model} failed on attempt ${attempt}:`, err?.message || err);

        // Standard errors indicating high demand capacity spikes or rate limit exhaustion
        const isTransient = 
          errorMessage.includes("429") || 
          errorMessage.includes("503") || 
          errorMessage.includes("500") || 
          errorMessage.includes("resource") || 
          errorMessage.includes("demand") || 
          errorMessage.includes("exhausted") || 
          errorMessage.includes("overloaded") || 
          errorMessage.includes("temporary") ||
          errorMessage.includes("spikes") ||
          errorMessage.includes("limit") ||
          errorMessage.includes("unavailable");

        if (isTransient && attempt < maxRetries) {
          console.log(`[Gemini SDK] Retrying with exponential backoff in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
          delay *= 2;
        } else {
          // If we can't retry or hit maxRetries, exit this model loop and fall back to the next model
          console.log(`[Gemini SDK] Model ${model} hit max retries or non-retriable error; falling back to next capable model...`);
          break;
        }
      }
    }
  }

  // If both models in the array failed, throw a readable exception
  throw lastError || new Error("AI 模型目前及各个备用节点承载压力过大，重试后仍未成功，请稍后再试。");
}

// API Endpoint to generate or refine travel itineraries
app.post("/api/generate-itinerary", async (req, res) => {
  try {
    const {
      destination,
      days,
      budgetLevel,
      interests,
      companions,
      season,
      refinePrompt,
      history,
    } = req.body;

    if (!destination) {
      return res.status(400).json({ error: "请输入旅行目的地" });
    }

    const durationDays = parseInt(days) || 3;
    const interestTags = Array.isArray(interests) ? interests.join("、") : (interests || "无特定偏好");

    let prompt = `你是一位经验极其丰富、在当地生活多年的专业旅行规划顾问与自由行向导。请为用户定制一份专业、真实、高实用性、可直接照着走的攻略方案。
目标目的地：${destination}
游玩天数：${durationDays}天
预算档次：${budgetLevel === "economic" ? "经济省钱" : budgetLevel === "luxury" ? "极致奢华" : "品质舒适"}
同行旅伴：${companions || "独自一人"}
出行季节/阶段：${season || "自适应当前季节"}
兴趣偏好标签：${interestTags}

请遵循以下专业原则规划行程：
1. 路线规划极度优化：同一日内的景点必须属于同一片区域，严禁跨大半个城市或走回头路。
2. 控制节奏合理性：杜绝走马观花式的特种兵拉练。每日安排2-3个重点特色活动/景点即可，必须预留交通和休息恢复时间。
3. 提供真实的本地经验：在 timeline items 的 description 里，要指出具体的本地人玩法、拍照点位秘境、省排队时间小技巧、或者需要提前预约的提醒。
4. 包含美食与备用方案：每一天提供恰如其分的特色餐饮搭配，以及万一遇上下雨、临时爆满时的实用B计划。
5. 实打实的开销计算：budgetBreakdown 需要包含合理的预估算（各项开销占比应契合旅行的档次定位，如省钱档减少住宿提高门票，品质档住宿占大头等）。`;

    if (refinePrompt) {
      prompt += `\n\n【微调修改意见】：用户在已生成的行程基础上，提出了以下具体的调整建议：\n"${refinePrompt}"\n请全力配合该需求，在保持总体行程科学合理的情况下，修改、增删相关日程，重构完美的行程攻略 JSON。`;
    }

    if (history && history.length > 0) {
      prompt += `\n\n【之前的行程参考】：${JSON.stringify(history)}`;
    }

    // Call our robust retry & fallback helper function
    const resultText = await generateItineraryData(prompt);

    const itineraryData = JSON.parse(resultText);
    return res.json(itineraryData);
  } catch (error: any) {
    console.error("Error generating itinerary:", error);
    return res.status(500).json({ error: error?.message || "服务器内部在生成攻略时发生错误。" });
  }
});

// Serve frontend assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    // Vite middleware for fast development feedback
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production from dist
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Travel Guide Developer Server running on port ${PORT}`);
  });
}

startServer();
