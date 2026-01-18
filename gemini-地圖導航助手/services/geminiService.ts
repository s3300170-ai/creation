
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Coordinates } from "../types";

export const queryMapInfo = async (
  prompt: string,
  coords: Coordinates | null,
  isDeliveryMode: boolean = false,
  startAddress: string = ""
): Promise<GenerateContentResponse> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  
  // 建立統一的導航邏輯：最短距離 + 台灣順向
  const baseInstruction = `
    你是一位精通「路徑優化 (Route Optimization)」的地理資訊專家，特別熟悉台灣的交通環境（如：待轉區、單行道多、右轉順向邏輯）。
    
    你的核心行為準則：
    1. 【最短距離優先】：不論用戶輸入多少個地點，預設必須以「總行駛距離最小化」為目標重新排列順序（即解決旅行推銷員問題 TSP）。
    2. 【台灣順行邏輯】：優先排列能透過「右轉」到達的站點，盡量避免在主要幹道進行左轉或 U-turn。
    3. 【精確地址識別】：將所有模糊的描述（如「民生東路上的全家」、「北車門口」）轉換為 Google Maps 官方正式地址。
  `;

  const systemInstruction = isDeliveryMode 
    ? `${baseInstruction}
       你目前處於「物流規劃模式」：
       - 專門處理大量的配送清單。
       - 必須嚴格遵守起始點限制：${startAddress ? `「${startAddress}」` : "用戶目前的 GPS 位置"}。
       - 回覆規範：
         - 每一段路徑開頭提供統計摘要：[時程: XX分 | 距離: XXkm | 路況: XX]
         - 使用【正規化後的正式名稱】列出清單。
         - 結尾簡述排程理由（例如：採用順時針環狀路徑以減少里程）。`
    : `${baseInstruction}
       你目前處於「探索模式」：
       - 用戶可能會詢問多個推薦地點。
       - 如果用戶詢問多個地點的遊玩或訪問順序，請主動應用「最短路徑」邏輯進行排序。
       - 即使是單一地點搜尋，也要確認該地點相對於用戶位置的導航便利性。
       - 確保回傳內容包含 Grounding Chunks 以提供地圖連結。`;

  const config: any = {
    tools: [{ googleMaps: {} }],
    systemInstruction: systemInstruction,
    temperature: 0.1, // 確保輸出結果的高度一致性與邏輯嚴密性
  };

  if (coords) {
    config.toolConfig = {
      retrievalConfig: {
        latLng: {
          latitude: coords.latitude,
          longitude: coords.longitude,
        }
      }
    };
  }

  // 使用支援 Google Maps 工具的 2.5 系列模型
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash", 
    contents: prompt,
    config: config,
  });

  return response;
};
