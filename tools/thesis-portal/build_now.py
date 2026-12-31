# -*- coding: utf-8 -*-
"""把核准的設計（A 版式＋C 時間軸＋論文大廳配色＋四葉草頭部）做成正式的論文總入口。
連結全部寫成靜態 HTML（不靠程式產生），沒有 JavaScript 也能點；程式只負責倒數、打勾、搜尋。"""
import html, re, sys
src, out = sys.argv[1], sys.argv[2]
design = open(src, encoding='utf-8').read()
css = design.split('<style>')[1].split('</style>')[0]
D = lambda i: f'https://drive.google.com/file/d/{i}/view'
F = lambda i: f'https://drive.google.com/drive/folders/{i}'
TEST = 'https://happened-settle-pie-complications.trycloudflare.com/v1/?t=GqoNwnfVuFP4G1eaHqHE2T162-Hex44oAOoM9rIYwgg'
THESIS = D('1-9gBek1Z_0xz9nlUU6lnaH1UK7IPm4ZC'); VERIFY = D('1M1rg43eNrLCTnLGSByztj9KPsMQ25tza'); INV = D('1GdZjYSvINV0axGBT1iEvkWOZYBO9j-TK')
M08 = '../m08-1219/?k=145&v=1212b'; ORAL = '../oral-prep/?k=145'; ARCH = 'archive/?k=145'
IC = {'W': '📘', 'P': '📕', '網': '🌐', '夾': '📁', '表': '📊', '舊': '🗂'}
e = lambda s: html.escape(s, quote=True)

# 每列：(種類, 標題, 說明, 連結, 是否重點, 另一個格式的標籤, 另一個格式的連結)；字串＝小分組標題；('old', 標題, [列…])＝收合的舊版
def R(k, t, d, h, key=0, al=None, ah=None): return (k, t, d, h, key, al, ah)
PACKS = [
 ('論文本體', 'var(--teal)', [
  R('W', '論文全文 最新版', 'Word，20261231-2，追蹤修訂。12/31 改：問題卡與開始頁說明、附錄三日期、3.9 生成式 AI 使用揭露（紅字待你確認）、附錄與參考文獻頁首頁碼；含 12/30 的 14 處與 12/29 的 54 項。引文還沒補齊，先不要給老師', THESIS, 1),
  R('P', '20261229-1 改了哪裡', 'PDF，顯示刪除線，106 頁。上一版 12/29 的 54 項修改；不含 12/30 的 14 處', D('12-P-yJXypOJDOL6wPyBpvRlXksATHFyt')),
  R('W', '論文全文 教授版', 'Word，20261223-7，寄給老師用', D('18sMuK0u5BQs3jd--s3uodS81Shah8V9n')),
  R('網', '論文檔案目錄（只列現行版）', '找任何檔案先來這裡；每份一個編號', '../files/?k=145', 1),
  R('W', '藍字待確認清單', '59 條，20261211-1。每一處藍字的頁碼與原因，看完改黑字用', D('1puT83q1OPzHu4NHe0_a5h3JoXCxKyDu9')),
  R('P', '智揚老師 Word 排版八章實作手冊', 'PDF，34 頁，照老師 1–8 節整理', D('1pAFpywrpxtMkYR2hpoI7gLLl8a1jmODr')),
  R('W', '論文第二版修改清單', '20 處＋建議；逐處接受或拒絕追蹤修訂時對照', D('1M2kqfRjF9ZlKDy1gIctBq5GtmYcz7Zif')),
  ('old', '舊版論文 14 份（對照用，都已標舊版勿看）', [
   R('舊', '20261231-1', '問題卡、開始頁說明、正式 4 張卡不寫同仁（已併入 20261231-2）', D('1IEEPsyoTZmFMQC8bPykz29ALus6DmZzQ')),
   R('舊', '20261230-1', '12/30 改 14 處引用用語與頁碼（已併入 20261231-1）', D('1kQDQpb4rJccfZgpsN98m9OBJ1EWEBL0P')),
   R('舊', '20261223-6', '答案鍵凍結、3.2.5 改「以同仁或雇主為提問者」', D('1jRhmKLW_kueTIofBjRDPos1C8s2i7jp7')),
   R('舊', '20261223-5', '附錄三 FAQ-11 依編修同仁覆核修字', D('1f9lei0SFzgomCwTjDEuDowEKfoYE6EZq')),
   R('舊', '20261223-4', '3.2.5 刪定稿句、第一章「個案」改「案件」', D('13oaK0DSPo8rB8vtKwYzKVB_I_YDGriUM')),
   R('舊', '20261223-3', '不再稱個案研究的第一版', D('1dbdUg1KMVc6K4NH0S4OrXGlrEZpUbgts')),
   R('舊', '20261223-2', '還稱為個案研究的那一版', D('1bi350MBchLd5msYHXPUDb4GMscZ0_UhI')),
   R('舊', '20261223-1', '還有 5 處紅字括號待確認的那一版', D('1Ekh0M_XQqozxVFgxRtw55YbtiglCNzr1')),
   R('舊', '20261215-6', '內容和 20261223-1 相同，只差版次', D('1sQogdC5HiT0T5znzfVkyUsnyanVdI9R7')),
   R('舊', '20261215-5', '附錄一第九節加「□ 我已年滿 18 歲」', D('1j2ds-nnbqIphB80mBNGBmLdmB__hi5Zx')),
   R('舊', '20261215-4', '書目整理成一份、放在參考文獻標題下', D('1lGpp5aXQQz-SOqLgTw-dDaUy7zyllAYQ')),
   R('舊', '20261215-3（你 12/17 調好的那份）', '第 8 句改案例說法、研究限制加一人編碼句', D('1-onhxi5Sp5sKKNszfNt6Xh6QqICJzT4o')),
   R('舊', '20261215-1', '新加 7 篇中文文獻的第一版', D('115USslN78Qq-b7KlFyXwxZWwCVPtP8Cu')),
   R('舊', '20261212-4', '受試者 24 位＋新加 4 篇', D('1aMg6B9uFXBaGJ4cYaAgZVjxreRXqHGU6'))])]),
 ('文獻', 'var(--orange)', [
  '現行：33 篇',
  R('夾', '論文 33 篇文獻總包', '雲端資料夾；一篇一個資料夾：原文、中英對照、研讀摘要；先開「00 總目錄」', F('1V4TBPmE1r4lQ-wDNl0QNd6fBsMXBRRJb'), 1),
  R('W', '論文引用逐句回原文核對結果', '12/30，研究者版。232 處引用：218 處相符、14 處有出入（已全部改入論文 20261230-1，第二節列出每一處改成什麼）；研讀摘要漏收的內容已補回 5 篇', VERIFY, 1),
  R('W', '33 篇文獻詳細版', '12/30，研究者版。每篇兩到三頁：要提取進論文的內容、必須放進論文的理由、回原文核對結果', D('1xEZANiyVCHNLpdrvMzeNH9ZFhGJYjRL-')),
  R('W', '33 篇文獻一頁重點', '12/29，研究者版。一篇一頁：三個重點、對本研究的幫助、引用在哪一節、口試可以怎麼說', D('1r33m4cGC0RpN_UBwQOo3khBvwkVXUW6i')),
  R('W', '33 篇文獻明細清冊', '12/30，研究者版。篇名、全部作者、年份、DOI、手上版本狀態、書目查核結果、需要另外找全文的清單', INV),
  R('W', '33 篇總目錄', '12/29。每篇講什麼；第 30～33 篇是 12/29 新增', D('18zUzoFVNYBVhqtYsFG6p12CjARKfFX4V')),
  R('P', '擴充完成清單', '完成哪幾篇', D('1lju799_QqodYl_y74Fk3qLS2f4a2sz2E'), 0, 'Word', D('1ktV9ZMVZDShEL3V6rhVY5YJCKSPrOv6x')),
  '第二章整合用',
  R('P', '18 篇文獻對照表', '17 頁；逐篇對照＋綜合討論草稿', D('1rekBwX_nmEbij6RylIPt19Uzewuu46WX'), 0, 'Word', D('1FFTreV5F25vCbkpt13JqXEbr7rddMO8U')),
  R('P', '遺珠 5 篇評估', '10 頁；18 篇不剔除、加入 5 篇', D('1Rbu7UzrU0tXTGtDlrx4es0lEuy3SfZV0'), 0, 'Word', D('12ocB3HKJOrBIc-rIpix_Zthr93vJCtP6')),
  '文獻管理軟體匯入（12/11）',
  R('夾', '18 篇匯入包', '雲端資料夾；匯入檔＋18 篇原文＋匯入說明', F('1WaJ11yPJR_YCaph2sMyxeNGLzzUA8Jyv')),
  R('表', '18 篇書目匯入檔', '版次 20261211-1', D('1Dj3wG2YNyzw-FywICEeUUGX0AGeZHvTV')),
  R('網', '18 篇參考文獻（教授版頁面）', '老師看到的樣子', '../m07-1212/refs/?k=145'),
  '要查時再點',
  R('網', '全文獻對照表（140 篇）', '最上方為本研究採用 33 篇索引；可只看採用的 33 篇、第二章引用或必讀', '../all-papers/?k=145'),
  R('表', '文獻總表 1223-2', '雲端；140 篇，和網頁全文獻對照表同一份', D('10bQ7pO0Shz8Ko17PeNzT4551wOYi8fMZ')),
  ('old', '舊版文獻總表（對照用）', [
   R('舊', '文獻總表 1209（已標舊版勿看）', '133 篇，少 B49、B51–B56', D('1uoD2hnBdE-0gstPT00y_hqhlXYWT2OUb'))])]),
 ('Meeting', 'var(--pink)', [
  '2027/3/6（六）內部口試',
  R('網', '3/6（六）內部口試準備', '口試簡報（PDF＋PowerPoint）、準備度盤點、委員可能提問（12/29）', ORAL, 1),
  '下次：1/2（六）晚上 7 點 Meeting 八',
  R('網', 'Meeting 八入口', '12/26 未開，沿用同一入口；論文、平台、文獻、修訂、檔案', M08, 1),
  R('網', 'Meeting 八總待辦', '紅框 4 件最重要', '../m08-1219/todo/?k=145&v=1212', 1),
  R('P', '總待辦', '手機看', D('1ITvOmQUW3Hsmtih0xBgbEg05Z5GL2kMg'), 0, 'Word', D('1zNOtdCdDfHWzN11bKko1VQhoi8q98d4t')),
  R('夾', '雲端 meeting-08 資料夾', '這次開會的所有檔案', F('1rjoLx7kwnMPsjfWkhiuzuO-ZrDJ4L9Vc')),
  R('網', '12/12 老師建議處理情況', '第二章文獻整合、研究方法、參考論文與文獻管理軟體', '../m08-1219/progress/'),
  '上次：12/12 Meeting 七',
  R('網', 'Meeting 七｜教授入口', '老師看過的頁面', '../m07-1212/?v=1211'),
  R('網', '12/12 老師建議（原始紀錄）', '含文獻管理軟體書籍章節完整步驟', '../m07-1212/todo/?k=145'),
  R('P', '老師建議', '手機看', D('1aS7of-2U9B3FRKmzHmZxSjUnxPtRLy03'), 0, 'Word', D('1Au9NgHiSRWlVaJiS-ocPwZur3eLZZwk5')),
  R('P', '進度報告', '7 頁，教授版', D('1WWTZY1usAPKI0Ie9K2TpPvEt_c8_Erbq'), 0, 'Word', D('1GvKfTN91CkDXBNohFM3bcs2ilmb81ap-')),
  R('網', '研究關聯圖', '按研究問題點開文獻與交辦', '../m07-1212/graph/?k=145')]),
 ('平台與資料', 'var(--purple)', [
  R('網', '測試平台（meeting 同學試測用，12/11）', '兩張卡各用一種查找方式，再回答 5 題；手機或電腦都能開；不列入研究資料', TEST, 1),
  R('P', '答案鍵覆核對照表', '7 頁；給 P 同仁覆核 6 題；列出和 11/27 凍結版的差異', D('1grWrr8fKx5ziA0qu0dLVNuLYZNr6cvPz'), 1, 'Word', D('1NgMd0dgSj9uJVdMSxLHok1QKJ5UNaUSM')),
  R('P', '平台施測版規格', '34 頁，20261223-3；轉正後版本：正式資料夾、18 歲勾選與作廢按鈕截圖', D('1K5GvT4mbd_TG4dpGWu4seIViyD2tgzKr'), 0, 'Word', D('11190hjfIVGac8fd8Rvkyh7yiyStpp9sJ')),
  R('W', '法規清單（11/22）', '平台用的正式法規段落；凍結答案時對照', D('1VhF2MsyOr-lAfA0Bf1nC8wKDd751BJh2')),
  R('P', '官方問答 144 題', '查正式說法時對照', D('1XjSWraafZ7RgYSj0jXCGXaKC7UonY5YM'), 0, 'Word', D('1XUg-Y7FIS-YS2haDLk1VbtoAuwq5ewvE')),
  ('old', '舊版規格（對照用，已標舊版勿看）', [
   R('舊', '規格 20261211-1', 'PDF', D('1bTKnc-kvP5yyy6CXRRtQAVoVNUjKpfVH'), 0, 'Word', D('1IdCcLyI6UxxWwWsvrBXQsH_GxQfFOtjr'))])]),
]
TODO = [
 ('t1', '用 Word 逐處看 20261231-2 的追蹤修訂（12/31 兩輪＋12/30 的 14 處＋12/29 的 54 項），3.9 紅字確認 AI 工具與用途', THESIS, '開論文'),
 ('t2', '對著核對結果清單第二節，決定每一處接受或拒絕', VERIFY, '開清單'),
 ('t3', '文獻軟體改 3 筆書目（Hennink 與 Kaiser、Hertzum、林思妤），Furnas 重新匯入', INV, '看清冊'),
 ('t4', '1/2（六）晚上 7 點 Meeting 八：請老師確認新題目', M08, '會議入口')]
STEPS = ['追蹤修訂稿', '你逐處看修訂', '接受修訂、另存 -2', '引文進文獻軟體', '出教授版']

def row(r):
    k, t, d, h, key, al, ah = r
    trial = ' data-v1trial="1"' if h == TEST else ''
    alt = f'<a class="alt" href="{e(ah)}" target="_blank" rel="noopener">{e(al)}</a>' if al else ''
    return (f'<div class="row{" key" if key else ""}"><a class="main"{trial} href="{e(h)}" target="_blank" rel="noopener">'
            f'<span class="ic" aria-hidden="true">{IC[k]}</span><span class="t"><b>{e(t)}</b><span>{e(d)}</span></span></a>{alt}</div>')
def count(items): return sum(1 for x in items if isinstance(x, tuple) and x[0] != 'old')
def pack(name, c, items):
    o = [f'<section class="pack"><div class="win" style="--c:{c}"><div class="barz"><i></i><i></i><i></i><small>{count(items)} 項</small></div><h2>{name}</h2></div><div class="list">']
    for x in items:
        if isinstance(x, str): o.append(f'<div class="grp">{e(x)}</div>')
        elif x[0] == 'old': o.append(f'<details class="old"><summary>{e(x[1])}</summary>' + ''.join(row(r) for r in x[2]) + '</details>')
        else: o.append(row(x))
    o.append('<div class="none" hidden>這一包沒有符合的檔案</div></div></section>')
    return ''.join(o)

clover = re.search(r'<svg class="clover" .*?</svg>', design, re.S).group(0)
big = clover.replace('class="clover"', 'class="clover big"')
extra_css = """
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
html{-webkit-text-size-adjust:100%}body{margin:0;overflow-wrap:anywhere}
.row{align-items:center}.row .main{display:flex;gap:8px;align-items:baseline;flex:1;min-width:0}
.row .alt{flex:none;font-size:12.5px;font-weight:700;border:1.5px solid var(--line);border-radius:999px;padding:1px 9px;color:var(--mute);min-height:28px;display:inline-flex;align-items:center}
.row .alt:hover{border-color:var(--ink);color:var(--ink)}
.grp{margin:12px 6px 2px;padding-top:8px;border-top:1px dashed var(--line);font-size:13px;font-weight:900;color:var(--mute);letter-spacing:.04em}
.list>.grp:first-child{border-top:0;margin-top:2px;padding-top:0}
details.old{margin:8px 0 0;border:1.5px dashed var(--line);border-radius:10px;padding:0 6px}
details.old summary{cursor:pointer;padding:8px 4px;color:var(--mute);font-size:14px;font-weight:700}
details.old .row{opacity:.85}
.tip{grid-column:span 12;border:2px solid var(--yellow);background:#FFF8E1;border-radius:12px;padding:10px 16px;font-size:14.5px}
.tip summary{cursor:pointer}
.how{grid-column:span 12;color:var(--mute);font-size:13.5px;border:1px solid var(--line);border-radius:12px;padding:10px 16px}
[hidden]{display:none!important}
"""
todo_html = ''.join(f'<div class="todo"><input type="checkbox" id="{i}"><label for="{i}">{e(t)}</label><a href="{e(h)}" target="_blank" rel="noopener">{b}</a></div>' for i, t, h, b in TODO)
steps_html = '<i>→</i>'.join(f'<span class="{"done" if i < 1 else "now" if i == 1 else ""}">{"✓ " if i < 1 else ""}{s}</span>' for i, s in enumerate(STEPS))
page = f"""<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>論文總入口</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700;900&family=Space+Grotesk:wght@500;700&display=swap">
<style>{css}{extra_css}</style>
</head>
<body>
<div class="wrap">
  <header class="head">
    <div class="mark">{clover}<div><span class="kicker">Tarshar 的碩士論文</span><h1>論文總入口</h1><p id="sub">只要記這一頁。最後更新：2026-12-31</p></div></div>
    <label class="find"><span aria-hidden="true">🔎</span><input id="q" type="search" placeholder="找檔案，例如：教授版、清冊、答案鍵" aria-label="搜尋檔案"></label>
  </header>
  <div class="grid">
    <section class="next" id="today">
      {big}
      <span class="eyebrow">現在輪到你</span>
      <h2>用 Word 逐處看 20261231-2 的追蹤修訂</h2>
      <p>12/31 改問題卡、開始頁說明、附錄日期、生成式 AI 揭露與頁首頁碼，加上 12/30 的 14 處與 12/29 的 54 項。引文還沒補齊，先不要給老師。</p>
      <a class="btn" href="{e(THESIS)}" target="_blank" rel="noopener">開論文全文 →</a>
      <div class="steps">{steps_html}</div>
    </section>
    <div class="counts">
      <a class="count" style="--c:var(--orange)" href="{e(M08)}" target="_blank" rel="noopener"><span class="n" id="dm">·</span><span><b>天後 Meeting 八</b><span>1/2（六）晚上 7 點</span></span></a>
      <a class="count" style="--c:var(--pink)" href="{e(ORAL)}" target="_blank" rel="noopener"><span class="n" id="dor">·</span><span><b>天後 內部口試</b><span>3/6（六）｜簡報、盤點、提問</span></span></a>
    </div>
    <section class="road">
      <h3>到 3/6 內部口試的路<small id="roadn"></small></h3>
      <div class="track"><i id="bar" style="width:23%"></i><span class="me" id="me" style="left:23%">今天</span></div>
      <ol><li style="--c:var(--teal)"><span class="d">12/12</span><b>Meeting 七</b><span>老師建議已逐項處理</span></li>
      <li class="now" style="--c:var(--teal)"><span class="d">12/31</span><b>論文 20261231-2</b><span>等你看追蹤修訂</span></li>
      <li style="--c:var(--orange)"><span class="d">1/2（六）19:00</span><b>Meeting 八</b><span>請老師確認新題目</span></li>
      <li style="--c:var(--pink)"><span class="d">3/6（六）</span><b>內部口試</b><span>簡報第一版已有</span></li></ol>
    </section>
    <section class="win w-todo" style="--c:var(--teal)"><div class="barz"><i></i><i></i><i></i><b>輪到你的事</b><small id="tn"></small></div><div class="in" id="todos">{todo_html}</div></section>
    <section class="win w-stat" style="--c:var(--orange)"><div class="barz"><i></i><i></i><i></i><b>文獻現況</b></div><div class="in">
      <div class="big"><div><b>33</b><span>篇採用文獻</span></div><div><b>232</b><span>處引用已回原文核對</span></div></div>
      <div class="bar"><i style="width:78.8%;background:var(--teal)"></i><i style="width:12.1%;background:var(--yellow)"></i><i style="width:3%;background:var(--pink)"></i><i style="width:6.1%;background:#fff"></i></div>
      <div class="lg"><span style="--k:var(--teal)">正式版 26</span><span style="--k:var(--yellow)">預印本 4</span><span style="--k:var(--pink)">只有節錄 1</span><span style="--k:#C9CED4">沒有 PDF 2</span></div>
      <div class="bar"><i style="width:94%;background:var(--teal)"></i><i style="width:6%;background:var(--orange)"></i></div>
      <div class="lg"><span style="--k:var(--teal)">與原文相符 218</span><span style="--k:var(--orange)">有出入、已改 14</span></div>
    </div></section>
    <section class="win w-wait" style="--c:var(--purple)"><div class="barz"><i></i><i></i><i></i><b>等別人</b><small>2</small></div><div class="in">
      <div class="wait"><b>布布</b>找 Guest 等（2006）那篇的全文</div>
      <div class="wait"><b>茜茜</b>等你看完修訂：核對 33 筆引文、出教授版</div>
    </div></section>
    <p class="hello" id="packs">嗨！這裡是你的<b>論文大廳</b>，今天想去哪裡？📍</p>
    <div class="packs">{''.join(pack(*p) for p in PACKS)}</div>
    <details class="tip"><summary><b>把這頁放到手機桌面</b>（點開看做法）</summary>用 Safari 打開這頁 → 按下方「分享」方塊 → 選「加入主畫面」。之後點桌面圖示就到這裡。</details>
    <div class="how"><b>這頁怎麼整理的</b>：分三層。第 1 層是最上面的「現在輪到你」、倒數、時間軸與三張卡，今天要用的都在這裡；第 2 層是四個包（論文本體、文獻、Meeting、平台與資料），每包先放現行的，舊版收在包內最下面；第 3 層是歸檔。維護規則：新東西放進對的包；換版時舊的移到包內「舊版」或第 3 層；連結一律不刪。打勾只記在這台裝置上。</div>
  </div>
  <p class="foot"><a href="{ARCH}">📦 第 3 層｜歸檔：舊的 meeting、研讀包、歷史資料 ›</a><a href="../../?k=145">回研讀庫</a></p>
</div>
<script>
(function(){{
var now=new Date(),d0=new Date(now.getFullYear(),now.getMonth(),now.getDate());
function days(y,m,d){{return Math.max(0,Math.ceil((new Date(y,m-1,d)-d0)/864e5))}}
var store={{get:function(k){{try{{return localStorage.getItem(k)}}catch(e){{return null}}}},set:function(k,v){{try{{localStorage.setItem(k,v)}}catch(e){{}}}}}};
function $(id){{return document.getElementById(id)}}
var boxes=[].slice.call(document.querySelectorAll('.todo input'));
function drawTop(){{
 var left=boxes.filter(function(b){{return !b.checked}}).length,dor=days(2027,3,6);
 $('sub').textContent='今天 '+(now.getMonth()+1)+'/'+now.getDate()+'｜還有 '+left+' 件事輪到你｜最後更新 12/31';
 $('dm').textContent=days(2027,1,2);$('dor').textContent=dor;$('roadn').textContent='還有 '+dor+' 天';
 var s=new Date(2026,11,12),e=new Date(2027,2,6),pct=Math.min(100,Math.max(0,(d0-s)/(e-s)*100));
 $('bar').style.width=pct+'%';$('me').style.left=pct+'%';$('me').textContent='今天 '+(now.getMonth()+1)+'/'+now.getDate();
 $('tn').textContent=(boxes.length-left)+' / '+boxes.length;
}}
boxes.forEach(function(b){{b.checked=store.get('tp-'+b.id)==='1';b.addEventListener('change',function(){{store.set('tp-'+b.id,b.checked?'1':'0');drawTop()}})}});
$('q').addEventListener('input',function(ev){{
 var q=ev.target.value.trim().toLowerCase();
 [].forEach.call(document.querySelectorAll('.pack'),function(p){{
  var n=0;
  [].forEach.call(p.querySelectorAll('.row'),function(r){{var ok=!q||r.textContent.toLowerCase().indexOf(q)>=0;r.hidden=!ok;if(ok&&!r.closest('details'))n++}});
  [].forEach.call(p.querySelectorAll('details.old'),function(d){{var m=d.querySelectorAll('.row:not([hidden])').length;d.hidden=!!q&&!m;if(q&&m){{d.open=true;n+=m}}}});
  [].forEach.call(p.querySelectorAll('.grp'),function(g){{g.hidden=!!q}});
  p.querySelector('.none').hidden=n>0;
 }});
}});
drawTop();
}})();
</script>
</body>
</html>
"""
open(out, 'w', encoding='utf-8').write(page)
old = open(sys.argv[3], encoding='utf-8').read()
hrefs = lambda s: set(html.unescape(h) for h in re.findall(r'href="([^"#][^"]*)"', s))
miss = hrefs(old) - hrefs(page)
print('舊頁連結', len(hrefs(old)), '新頁連結', len(hrefs(page)), '舊頁有、新頁沒有：', miss or '無')
print('v1trial', page.count('data-v1trial'), 'bytes', len(page.encode()))
