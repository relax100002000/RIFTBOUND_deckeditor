# RIFTBOUND_deckeditor

符文戰場 (Riftbound) 的組牌器，以 WIXOSS_deckeditor 為基礎改寫（與 WWB_deckeditor / ANGE_UNITE_deckeditor 同架構）。

## 使用方式
直接用瀏覽器開啟 `index.html`。

- 右側搜尋結果點一下 → 加入牌組（依種類自動放進 傳奇／戰場／符文牌組／主牌組）；牌組中點一下 → 移除；牌組中右鍵 → 再加一張同卡
- 點別張傳奇會直接替換目前的傳奇
- 滑鼠移到卡片上顯示大圖與效果（不顯示繪師、稀有度、收錄系列）；按住 ALT 可鎖定預覽
- 異圖：點預覽大圖時，有異圖的卡會開卡圖選擇視窗，選哪張就用該卡圖加入牌組；預覽的是牌組裡的卡時，改為替換那一張的卡圖。牌組中 ALT＋點卡也可替換卡圖（右鍵再加一張會沿用同卡圖）
  - 牌組代碼／CSV／Deck List 會記錄異圖卡號（例：OGN-007a、SFD-227*、VEN-SP3），讀取時還原成該卡並套上卡圖；張數限制照原卡計算
- 左上「🌐 EN／🌐 中文」切換語言：卡名・能力文字・卡圖（英文版官方卡圖）・介面文字一起切換，設定會記住；搜尋時中英文都能用
- 卡池跟著語言切換（index.html 與 search/ 相同）：中文＝中文版卡池（OGN／OGS／SFD／UNL，769 種），EN＝英文版卡池（全部 6 彈，1103 種）。中文時不能加入血海深仇 (VEN)／熠耀光彩 (RAD) 的卡；牌組裡已有的會以藍色虛線框標示「環境外」，不會自動移除
- 主牌組中第一張符合傳奇英雄的英雄單位會標示「★選定英雄」
- 「只顯示傳奇流派可用的卡」：依目前傳奇的兩個流派篩選（無色卡、戰場一律顯示；專屬卡只顯示該英雄的）
- Deck Code：匯出／匯入牌組代碼、下載 CSV、存到 Deck List (localStorage)
- Deck View／Card List：檢視整副牌組
- Comment：每張卡可寫備註，可匯出／匯入 JSON

## 加卡限制
- 不做構築規則檢查（流派、選定英雄等），只在加卡時擋張數上限
- 傳奇 1 張
- 主牌組 40 張、同卡 3 張、專屬卡 (Signature) 合計 3 張
- 符文牌組 12 張
- 戰場 3 張、同卡 1 張
- 衍生物 (Token) 可搜尋但不能放進牌組
- 禁止卡：依官方 [Rules Hub](https://playriftbound.com/en-us/rules-hub/)「Constructed Format Legality」（2026-11-23 版）標示，**只標示不阻擋**
  - Standard（也適用 2v2）：紅色實線框＋加入時提示，共 22 張 — 打擊宣言 Called Shot、艾克－回溯 Ekko, Recurrent、達瑞文－征服勇士 Draven, Vanquisher、戰或逃 Fight or Flight、廢物利用 Scrapheap、匿蹤追獵者 Stealthy Pursuer、卡牌騙術 Stacked Deck、Riven, Broken Blade、中婭沙漏 Zhonya's Hourglass、星角獸牧人 Stellacorn Herder、夜曲－夢魘 Nocturne, Horrifying、割魂手喇煞 Rhasa the Sunderer、布琳希爾．雷霆之歌 Brynhir Thundersong、耀眼極光 Dazzling Aurora、誘餌鉤 Baited Hook；戰場 競技場之巔 The Arena's Greatest、登峰之路 Aspirant's Climb、夢境之樹 The Dreaming Tree、力量方尖碑 Obelisk of Power、掠奪者船頭 Reaver's Row、燦星之泉 Star Spring、神皇座台 Emperor's Dais
  - 2v2 Constructed 另禁：傳奇 無極劍聖 Master Yi, Wuju Bladesman（橘色虛線框）
  - 更新：改 `tools/build_card_info.py` 裡的 `BAN_LIST`／`BAN_LIST_2V2`／`BAN_LIST_DATE` 後重新執行（官方目前沒有限制卡制度）

## 資料
- 卡片資料・卡圖：[符文戰場 卡牌圖集](https://playriftbound.com/zh-tw/card-gallery/)（2026-12-17 取得）
  - 收錄全部 6 彈共 1103 種；官網繁中版目前只有 起源 (OGN)、起源－試煉之地 (OGS)、鑄魂淬鍊 (SFD)、潛能怒放 (UNL) 是中文（769 種，中文卡池），血海深仇 (VEN)、熠耀光彩 (RAD) 只有英文（只在 EN 卡池）
  - 英文名・英文能力・英文卡圖取自官網 en-us 卡牌圖集；英文版缺一般版時改用同號異圖的英文資料（2026-11 曾缺 SFD-054 賈克斯，2026-12 已補上）
  - 異圖（卡號帶 a／*／SP、或超過系列總數的超框號碼）不另收成一張卡；同名同類卡（例：符文、重印卡）以最早系列的一般版為準，收錄系列合併顯示
  - 異圖另存在 `js/alt_arts.js`：210 張卡、304 種異圖（含其他系列卡圖不同的重印版），中英文卡圖分開記錄
- 卡圖直接外連官方圖床 `cmsassets.rgpub.io`；讀不到時自動改用文字卡圖
- 更新資料：
  1. 在官網卡牌圖集頁的 Console 執行 `tools/scrape_riftbound_console.js`，點黃色按鈕下載 `riftbound_cards.json`
  2. 放到 `tools/`，執行 `python tools/build_card_info.py` 產生 `js/card_info.js` 與 `js/alt_arts.js`

## Release note
20261231 v1.12
1. 卡池跟著語言切換：中文＝中文版卡池（OGN／OGS／SFD／UNL），EN＝英文版卡池（全部 6 彈）；index.html 與 search/ 都適用。卡表恢復收錄血海深仇 (VEN)、熠耀光彩 (RAD)（769 → 1103 種，異圖 146 → 210 張卡）
2. 中文時加入 VEN／RAD 的卡會提示並擋下；牌組中已有的以藍色虛線框標示「環境外」並顯示張數（index.html 與 search/ 牌組列都是）

20261231 v1.11
1.search/：牌組面板新增「刪除」按鈕，可刪除已儲存的牌組（與 deckeditor 主頁共用）

20261230 v1.10
1.search/：卡圖依捲動位置優先讀取（進入畫面才讀，快速捲過還沒讀完的卡圖會取消，讓頻寬留給目前看得到的卡）

20261228 v1.09
1.search/：黑暗模式下卡片資料表內的按鈕（如「列出專用卡」「關聯卡」）看不到字，改為淺色底深色字

20261228 v1.08
1.禁限卡外框統一樣式（禁止＝紅色實線、2v2 禁止＝橘色虛線）；search/ 外框樣式統一

20261224 v1.07
1.search/：卡圖讀取失敗時自動重試（隔 1.5／4／8 秒，仍失敗則捲回畫面時再試），修正手機快速滑動時部分卡圖讀不出來

20261223 v1.06
1.search/ 卡片搜尋頁：卡片詳細頁可左右滑切換上一張／下一張(往左滑＝下一張、往右滑＝上一張；短距離、上下或斜向滑動不會切換)

20261222 v1.05
1.手機版：牌組列展開時縮小高度，不再擋住卡片庫

20261222 v1.04
1. 只收錄繁中卡池：卡表移除英文版專屬系列血海深仇 (VEN)、熠耀光彩 (RAD)（1103 → 769 種，異圖 210 → 146 張卡）；收錄系列只留 OGN／OGS／SFD／UNL
2. 拿掉「中文版／英文版環境」切換（卡池固定為繁中），保留「🌐 EN／中文」語言切換；search/ 搜尋頁同步只含繁中卡池
3. `tools/build_card_info.py` 產生卡表時自動只保留繁中系列的卡

20261222 v1.03
1. 新增 search/index.html：手機友善的卡片搜尋頁（可安裝成 App，含「返回 Card Search」連結）。篩選：種類／英雄・專屬・衍生物／流派（任一・全部・完全一致）／費用／戰力／標籤／目前傳奇可用／系列；搜尋語法（d: 流派、e: 能量、m: 戰力、p: 符能、t: 種類、s: 系列、is:champion／signature／token／ban 等，中英文都可搜）；中／EN 語言切換（與組牌器共用設定）；異圖切換；詳情頁不顯示レアリティ・繪師・收錄系列
2. 搜尋頁組牌功能：畫面底部可收合的牌組列（傳奇1／戰場3／符文牌組12／主牌組40），牌組清單與 Deck Code 和 index.html 共用 localStorage（RBDeckNameList），可載入 index.html 存的牌組，儲存／另存後 index.html 也看得到；同名卡3張、專屬卡合計3張、戰場同卡1張、衍生物不能加入；禁止卡只提示不阻擋；異圖以異圖卡號記錄（例：OGN-007a、SFD-227*）
3. 牌組列展開時：點卡庫的卡＝加入牌組，長按1秒＝看詳細；收起時點卡＝看詳細；詳情頁有「＋加入牌組」（可選異圖後加入）；長按1秒（電腦右鍵）牌組裡的卡圖＝更換卡圖；「匯出」顯示 Deck Code，「匯入」貼上 Deck Code

20261217 v1.02
1. 卡片資料更新（2026-12-17）：潛能怒放 (UNL) 改為繁中卡名・能力・卡圖，中文版環境變為 OGN／OGS／SFD／UNL；官網另修正部分卡片的流派、文字與卡圖
2. 禁卡表更新為 2026-11-23 版：Standard 新增 8 張卡＋2 張戰場（共 22 張）

20261130 v1.01
1. 新增異圖切換：點預覽大圖選卡圖加入牌組（預覽牌組的卡時改為替換），牌組中 ALT＋點卡也可替換；牌組代碼記錄異圖卡號（例：OGN-007a、SFD-227*、VEN-SP3）。異圖資料 js/alt_arts.js：210 張卡、305 種異圖
2. Comment 欄新增「更新」按鈕，按下才儲存並顯示結果（取消離開輸入框時自動存檔）

20261103 v1.00
1. First release.
