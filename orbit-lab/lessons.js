"use strict";
// All distances in the model use Earth radii; displayed times are SI seconds.
const RE = 6370000, MU = 3.986004418e14, TAU = 2 * Math.PI;
const timeUnit = Math.sqrt(RE ** 3 / MU);
function orbit(r, m = 1000, M = 1) {
  const omega = Math.sqrt(M / r ** 3) / timeUnit;
  const a = MU * M / (r * RE) ** 2;
  return {r, m, M, omega, T: TAU / omega, v: omega * r * RE, a, F: m * a};
}
function item(text, options, answer, feedback = []) { return {text, options, answer, feedback}; }
const lessons = [
  {
    explainHint:"比較 F𝗀 = GMm/r² 和 v² = GM/r，哪一式仍含衛星質量 m？",
    name:"重量級對決", condition:"衛星 A 和 B 在同一圓軌道上運行。B 的質量是 A 的 4 倍。",
    bodies:[orbit(2), orbit(2, 4000)],
    predict:[
      item("哪一顆衛星先繞完一圈？",["A 較快","B 較快","同時完成"],2,["B 的引力和質量都增至 4 倍，a = F𝗀/m 的大小相同。","較大的引力也作用在較大的質量上。比較 F𝗀/m，再看兩個圈數計。"]),
      item("哪一顆受到的萬有引力較大？",["A 較大","B 較大","兩者相同"],1,["在相同距離，質量較大的 B 受到較大的引力。","","留意箭頭長度。相同半徑下，F𝗀 與衛星質量成正比。"])
    ],
    observe:"兩星各從自己的起點出發。比較圈數和指向地心的引力箭頭。",
    explain:item("消去等式兩邊的 m 後，哪個量仍受衛星質量影響？",["速率 v","週期 T","引力 F𝗀"],2),
    transfer:item("X、Y 在同一圓軌道，X 的質量是 Y 的 3 倍。哪些敘述正確？",["只有 (1)","只有 (2)","只有 (1)、(3)","只有 (2)、(3)"],3),
    transferNote:"(1) X 較快　(2) 兩星加速度大小相同　(3) X 的引力是 Y 的 3 倍",
    why:"同 r、同 M 時，v² = GM/r、a = GM/r²；F𝗀 = ma。",
    card:"同 M、同 r：a、v、T 與 m 無關；F𝗀 ∝ m。"
  },
  {
    explainHint:"先用 v² = GM/r 求速率比，再用 ω = v/r 求角速度比。",
    name:"內外圈賽跑",condition:"兩顆衛星質量相同。外圈 B 的軌道半徑是內圈 A 的 4 倍。",
    bodies:[orbit(2),orbit(8)],
    predict:[item("B 的週期是 A 的多少倍？",["¼ 倍","1 倍","4 倍","8 倍","16 倍"],3,["比較兩種模式。只有同一轉盤上的兩點共用角速度。","切換到轉盤，看哪些物體須同時繞完一圈。","外圈路程是 4 倍，速率只有一半。","","T² 的比例是 4³，求 T 的比例還要開平方。"])],
    observe:"先播放至 B 完成一圈，再切換到轉盤，比較兩次的圈數。",
    explain:item("衛星模式下，r 增至 4 倍，v 和 ω 分別變為多少倍？",["4、1","½、⅛","½、¼"],1),
    transfer:item("同一行星的兩顆衛星，P 的軌道半徑是 Q 的 2 倍。P 的週期是 Q 的多少倍？",["2","2√2","4","8"],1),
    why:"由 v² = GM/r 和 T = 2πr/v 得 T² ∝ r³。半徑增至 2 倍，週期增至 √8 倍。",
    card:"同 M：v ∝ 1/√r；T² ∝ r³；ω ∝ 1/√r³。"
  },
  {
    explainHint:"從地心到地表，再從地表到衛星。兩段距離要如何組合？",
    name:"高度陷阱",condition:"A、B 質量相同。A 離地面一個地球半徑，B 離地面兩個地球半徑。",
    bodies:[orbit(2),orbit(3)],
    predict:[item("B 受到的萬有引力是 A 的多少倍？",["½","¼","4/9","2/3"],2,["先把地球半徑加進高度，再用平方反比。","尺標從地心量起。兩星的軌道半徑分別為 2Rᴇ 和 3Rᴇ。","","半徑比為 2:3，引力比要將 2/3 平方。"])],
    observe:"從地心量到地表，再加上衛星高度。對照兩條尺標和引力數據。",
    explain:item("萬有引力公式中的 r 應代入哪一項？",["h","Rᴇ + h","2h"],1),
    transfer:item("一顆衛星離地面一個地球半徑。該處重力場強度是地面的多少倍？",["½","¼","1/9","1"],1),
    why:"r = Rᴇ + h = 2Rᴇ。場強比為 (Rᴇ / 2Rᴇ)² = ¼。",
    card:"r = Rᴇ + h；在相同中心天體附近，g′ = GM/r²。"
  },
  {
    explainHint:"分辨大寫 M 和小寫 m，找出等號兩邊共同的因子。",
    name:"換個中心天體",condition:"比較同一顆衛星的兩次實驗。軌道半徑相同，中心天體質量從 M 增至 4M。",
    bodies:[orbit(2),orbit(2,1000,4)],
    predict:[item("繞 4M 行星時，週期變成原來的多少倍？",["4 倍","1 倍","½ 倍","¼ 倍"],2,["引力增大時，維持相同半徑圓軌道所需的速率也增大。","消去的是衛星質量 m，中心天體質量 M 仍在式中。","","v² 與 M 成正比，v 的變化要開平方。"])],
    observe:"兩個獨立系統使用同一時鐘。比較各自完成的圈數。",
    explain:item("GMm/r² = mv²/r 中，哪個質量可從等式兩邊消去？",["衛星質量 m","天體質量 M","兩者皆可"],0),
    transfer:item("已知衛星的軌道半徑 r 和週期 T，中心天體質量 M 如何表示？",["4π²r³/(GT²)","4π²r²/(GT)","GT²/(4π²r³)"],0),
    why:"把 v = 2πr/T 代入 v² = GM/r，整理得 M = 4π²r³/(GT²)。",
    card:"同 r：v ∝ √M；T ∝ 1/√M；M = 4π²r³/(GT²)。"
  }
];
const demos = [
  {name:"關掉萬有引力",condition:"先讓衛星在圓軌道運行，再請全班指出引力消失那一刻的運動方向。"},
  {name:"調整切向初速",condition:"從同一個發射點開始，把衛星的運動軌跡與原來的參考圓比較。"},
  {name:"太空人的磅秤",condition:"太空站離地面約 400 km。請全班估計太空人在站內所受的重力加速度。"},
  {name:"離堂三題",condition:"請學生在紙上作答，然後逐題揭曉。"}
];
