/* ============================================================
   Poker Assistant — app.js
   ============================================================ */

// ─── State ───────────────────────────────────────────────────
const state = {
  apiKey: localStorage.getItem('poker_api_key') || '',
  capturedImage: null,        // base64 of captured/uploaded image
  cameraStream: null,
  pickerSlot: null,
  pickerRank: null,
  pickerSuit: null,
  holeCards: [null, null],
  lastAnalysis: null,
  history: JSON.parse(localStorage.getItem('poker_history') || '[]'),
};

const RANKS = ['A','K','Q','J','T','9','8','7','6','5','4','3','2'];
const SUITS = [
  { sym: '♠', cls: '', name: 'spades' },
  { sym: '♥', cls: 'red', name: 'hearts' },
  { sym: '♦', cls: 'red', name: 'diamonds' },
  { sym: '♣', cls: '', name: 'clubs' },
];

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (state.apiKey) {
    document.getElementById('apiKeyInput').value = state.apiKey;
  }
  renderPickerRanks();
  renderPickerSuits();
  renderHistory();
  renderPokerTable();
});

// ─── Settings ─────────────────────────────────────────────────
function toggleSettings() {
  document.getElementById('settingsPanel').classList.toggle('open');
}

function saveApiKey() {
  const key = document.getElementById('apiKeyInput').value.trim();
  if (!key) { showToast('⚠ Vui lòng nhập API key'); return; }
  state.apiKey = key;
  localStorage.setItem('poker_api_key', key);
  showToast('✓ Đã lưu API key');
  toggleSettings();
}

// ─── Tabs ─────────────────────────────────────────────────────
function switchTab(name, el) {
  document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + name).style.display = 'block';
  el.classList.add('active');
  if (name === 'table') setTimeout(renderPokerTable, 50);
  if (name === 'history') renderHistory();
}

// ─── Camera / Upload ──────────────────────────────────────────
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    state.cameraStream = stream;
    const video = document.getElementById('cameraStream');
    const placeholder = document.getElementById('placeholder');
    const previewImg = document.getElementById('previewImg');
    video.srcObject = stream;
    video.style.display = 'block';
    placeholder.style.display = 'none';
    previewImg.style.display = 'none';
    document.getElementById('snapBtn').style.display = 'flex';
    document.getElementById('clearBtn').style.display = 'flex';
  } catch (err) {
    showToast('⚠ Không mở được camera: ' + err.message);
  }
}

function snapPhoto() {
  const video = document.getElementById('cameraStream');
  const canvas = document.getElementById('captureCanvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0);
  state.capturedImage = canvas.toDataURL('image/jpeg', 0.85);
  stopCamera();
  showCapturedImage();
}

function stopCamera() {
  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach(t => t.stop());
    state.cameraStream = null;
  }
  document.getElementById('cameraStream').style.display = 'none';
  document.getElementById('snapBtn').style.display = 'none';
}

function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    state.capturedImage = ev.target.result;
    showCapturedImage();
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function showCapturedImage() {
  const img = document.getElementById('previewImg');
  img.src = state.capturedImage;
  img.style.display = 'block';
  document.getElementById('placeholder').style.display = 'none';
  document.getElementById('capturePreview').classList.add('has-image');
  document.getElementById('clearBtn').style.display = 'flex';
}

function clearImage() {
  state.capturedImage = null;
  stopCamera();
  const img = document.getElementById('previewImg');
  img.src = '';
  img.style.display = 'none';
  document.getElementById('placeholder').style.display = 'flex';
  document.getElementById('capturePreview').classList.remove('has-image');
  document.getElementById('clearBtn').style.display = 'none';
  document.getElementById('resultPanel').style.display = 'none';
}

// ─── Image Analysis (Vision) ──────────────────────────────────
async function analyzeImage() {
  if (!state.apiKey) { showToast('⚠ Chưa nhập API key — vào Cài đặt'); return; }
  if (!state.capturedImage) { showToast('⚠ Chưa chụp hoặc upload ảnh'); return; }

  const pos   = document.getElementById('myPosVision').value || 'không rõ';
  const stack = document.getElementById('stackVision').value || '100';
  const nPlayers = document.getElementById('activePlayers').value || '9';
  const action  = document.getElementById('actionBefore').value;
  const notes   = document.getElementById('extraNotes').value;

  const actionMap = {
    none: 'Chưa có action nào trước đó (first to act hoặc fold to me)',
    limp: 'Có người limp trước',
    raise: 'Có người open raise trước',
    '3bet': 'Có người 3-bet trước',
    allin: 'Có người all-in trước',
  };

  const prompt = `Bạn là chuyên gia GTO poker. Tôi gửi ảnh chụp màn hình bàn poker online.

THÔNG TIN:
- Vị trí của tôi: ${pos}
- Stack: ${stack} BB
- Số người còn active: ${nPlayers}
- Action trước tôi: ${actionMap[action] || action}
${notes ? '- Ghi chú: ' + notes : ''}

Hãy:
1. Đọc bài trên tay của tôi từ ảnh (nếu thấy rõ)
2. Đọc các thông tin khác thấy được: pot, stack đối thủ, community cards nếu có
3. Phân tích preflop theo GTO và đưa ra khuyến nghị

Trả lời theo cấu trúc sau (dùng tiếng Việt):

**BÀI NHẬN DIỆN:** [rank+suit của 2 bài]
**HẠNG BÀI:** [Premium/Strong/Playable/Marginal/Garbage]
**SỨC MẠNH:** [X/100]

**KHUYẾN NGHỊ:** [FOLD / CALL / RAISE / 3-BET / ALL-IN]
**SIZING:** [Nếu raise/bet: X BB vì sao]

**LÝ DO:**
[2-3 câu ngắn gọn, thực chiến]

**POT ODDS:** [Nếu cần call: có justify không?]

**RANGE ĐỐI THỦ:** [Dựa vào action trước, villain likely có range gì?]

**CẢNH BÁO:** [1 điều cần cẩn thận]`;

  showLoading('Đang phân tích ảnh...');

  // Extract base64 from data URL
  const base64Data = state.capturedImage.split(',')[1];
  const mediaType  = state.capturedImage.split(';')[0].split(':')[1]; // image/jpeg etc.

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': state.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-5',
        max_tokens: 1024,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType,
                data: base64Data,
              }
            },
            { type: 'text', text: prompt }
          ]
        }]
      })
    });

    const data = await response.json();
    hideLoading();

    if (!response.ok || data.error) {
      const msg = data.error?.message || `HTTP ${response.status}`;
      const detail = data.error?.type || '';
      showErrorPanel(`API Error: ${msg}`, detail, response.status);
      return;
    }

    const text = data.content?.[0]?.text || '';
    state.lastAnalysis = {
      type: 'vision',
      timestamp: Date.now(),
      image: state.capturedImage,
      pos, stack, nPlayers, action,
      text,
    };

    renderResult(text, 'resultPanel', 'resultBody', 'resultCards');
  } catch (err) {
    hideLoading();
    showErrorPanel('Lỗi kết nối', err.message, 0);
  }
}

// ─── Manual Analysis ──────────────────────────────────────────
function renderPickerRanks() {
  const container = document.getElementById('pickerRanks');
  if (!container) return;
  container.innerHTML = RANKS.map(r =>
    `<div class="rank-btn" data-rank="${r}" onclick="selectRank('${r}')">${r}</div>`
  ).join('');
}

function renderPickerSuits() {
  const container = document.getElementById('pickerSuits');
  if (!container) return;
  container.innerHTML = SUITS.map(s =>
    `<div class="suit-btn" data-suit="${s.sym}" onclick="selectSuit('${s.sym}','${s.cls}')">${s.sym}</div>`
  ).join('');
}

function openPicker(slot) {
  state.pickerSlot = slot;
  state.pickerRank = null;
  state.pickerSuit = null;
  document.getElementById('pickerArea').style.display = 'block';
  document.getElementById('pickerTitle').textContent = `Chọn bài #${slot}`;
  document.getElementById('pickerConfirm').style.display = 'none';
  document.querySelectorAll('.rank-btn').forEach(b => b.classList.remove('selected'));
  document.querySelectorAll('.suit-btn').forEach(b => b.classList.remove('selected'));
}

function closePicker() {
  document.getElementById('pickerArea').style.display = 'none';
}

function selectRank(r) {
  state.pickerRank = r;
  document.querySelectorAll('.rank-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.rank === r);
  });
  maybeShowConfirm();
}

function selectSuit(sym, cls) {
  state.pickerSuit = { sym, cls };
  document.querySelectorAll('.suit-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.suit === sym);
  });
  maybeShowConfirm();
}

function maybeShowConfirm() {
  if (!state.pickerRank || !state.pickerSuit) return;
  const preview = document.getElementById('cardPreview');
  preview.textContent = state.pickerRank + state.pickerSuit.sym;
  preview.className = 'card-preview ' + state.pickerSuit.cls;
  document.getElementById('pickerConfirm').style.display = 'flex';
}

function confirmPick() {
  const slot = state.pickerSlot;
  state.holeCards[slot - 1] = { rank: state.pickerRank, suit: state.pickerSuit.sym, cls: state.pickerSuit.cls };
  const face = document.getElementById(`manualCard${slot}Face`);
  face.textContent = state.pickerRank + state.pickerSuit.sym;
  face.className = 'card-face ' + state.pickerSuit.cls;
  closePicker();
}

async function analyzeManual() {
  if (!state.apiKey) { showToast('⚠ Chưa nhập API key'); return; }
  const [c1, c2] = state.holeCards;
  if (!c1 || !c2) { showToast('⚠ Chọn đủ 2 bài'); return; }

  const pos      = document.getElementById('manualPos').value;
  const stack    = document.getElementById('manualStack').value;
  const nPlayers = document.getElementById('manualPlayers').value;
  const action   = document.getElementById('manualAction').value;

  const actionMap = {
    none: 'Chưa ai action (first to act)',
    limp: 'Có người limp',
    raise: 'Có người open raise',
    '3bet': 'Có người 3-bet',
    allin: 'All-in trước',
  };

  const hand = `${c1.rank}${c1.suit}${c2.rank}${c2.suit}`;
  const prompt = `Bạn là chuyên gia GTO poker. Phân tích tình huống preflop:

Bài: ${hand}
Vị trí: ${pos}
Stack: ${stack} BB
Số người: ${nPlayers}-handed
Action trước: ${actionMap[action]}

Trả lời tiếng Việt theo cấu trúc:

**HẠNG BÀI:** [Premium/Strong/Playable/Marginal/Garbage]
**SỨC MẠNH:** [X/100]

**KHUYẾN NGHỊ:** [FOLD / CALL / RAISE / 3-BET / ALL-IN]
**SIZING:** [Nếu raise: bao nhiêu BB và lý do]

**LÝ DO:** [2-3 câu súc tích]

**SO SÁNH VỊ TRÍ:** [Vị trí này ảnh hưởng quyết định thế nào?]

**RANGE ĐỐI THỦ:** [Villain likely có range gì dựa vào action?]

**NẾU BỊ 3-BET:** [Nên làm gì nếu đối thủ 3-bet lại?]`;

  showLoading('Đang phân tích...');
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': state.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-opus-4-5',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json();
    hideLoading();
    if (!res.ok || data.error) {
      const msg = data.error?.message || `HTTP ${res.status}`;
      showErrorPanel(`API Error: ${msg}`, data.error?.type || '', res.status);
      return;
    }
    const text = data.content?.[0]?.text || '';
    state.lastAnalysis = { type: 'manual', timestamp: Date.now(), hand, pos, stack, nPlayers, action, text };
    renderResult(text, 'manualResultPanel', 'manualResultBody', null);
  } catch (err) {
    hideLoading();
    showErrorPanel('Lỗi kết nối', err.message, 0);
  }
}

// ─── Render Result ────────────────────────────────────────────
function renderResult(text, panelId, bodyId, cardsId) {
  const panel = document.getElementById(panelId);
  const body  = document.getElementById(bodyId);

  // Parse action recommendation for badge
  let badge = '';
  const actionMatch = text.match(/\*\*KHUYẾN NGHỊ:\*\*\s*([A-Z\-]+)/);
  if (actionMatch) {
    const act = actionMatch[1].trim();
    const cls = act.includes('FOLD') ? 'fold' : act.includes('ALL') ? 'allin' :
                act.includes('RAISE') || act.includes('BET') ? 'raise' :
                act.includes('CALL') ? 'call' : 'check';
    badge = `<span class="action-badge badge-${cls}">${act}</span>`;
  }

  // Parse strength for bar
  let strengthBar = '';
  const strMatch = text.match(/\*\*SỨC MẠNH:\*\*\s*(\d+)/);
  if (strMatch) {
    const pct = parseInt(strMatch[1]);
    const color = pct >= 70 ? '#22c55e' : pct >= 40 ? '#f59e0b' : '#ef4444';
    strengthBar = `
      <div style="margin: 8px 0 4px; font-size: 12px; color: #9099b8;">Sức mạnh bài: ${pct}/100</div>
      <div class="strength-bar-wrap">
        <div class="strength-bar-fill" style="width:${pct}%; background:${color}"></div>
      </div>`;
  }

  // Format text
  const formatted = text
    .replace(/\*\*KHUYẾN NGHỊ:\*\*\s*([A-Z\-]+)/g, (_, act) => {
      const cls = act.includes('FOLD') ? 'fold' : act.includes('ALL') ? 'allin' :
                  act.includes('RAISE') || act.includes('BET') ? 'raise' :
                  act.includes('CALL') ? 'call' : 'check';
      return `<strong>KHUYẾN NGHỊ:</strong> <span class="action-badge badge-${cls}">${act}</span>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');

  if (cardsId) {
    document.getElementById(cardsId).innerHTML = badge + strengthBar;
  }
  body.innerHTML = formatted;
  panel.style.display = 'block';
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ─── History ──────────────────────────────────────────────────
function saveToHistory() {
  if (!state.lastAnalysis) return;
  state.history.unshift(state.lastAnalysis);
  if (state.history.length > 50) state.history = state.history.slice(0, 50);
  localStorage.setItem('poker_history', JSON.stringify(state.history));
  showToast('✓ Đã lưu vào lịch sử');
}

function saveToHistoryManual() { saveToHistory(); }

function renderHistory() {
  const list  = document.getElementById('historyList');
  const empty = document.getElementById('historyEmpty');
  if (!list) return;
  if (state.history.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  list.innerHTML = state.history.map((item, idx) => {
    const date = new Date(item.timestamp).toLocaleString('vi-VN');
    const handDisplay = item.hand || '???';
    const actionMatch = item.text?.match(/\*\*KHUYẾN NGHỊ:\*\*\s*([A-Z\-]+)/);
    const action = actionMatch ? actionMatch[1] : '';
    const cls = action.includes('FOLD') ? 'fold' : action.includes('ALL') ? 'allin' :
                action.includes('RAISE') ? 'raise' : action.includes('CALL') ? 'call' : 'check';
    const summary = item.text?.split('\n').find(l => l.includes('LÝ DO'))
                    ?.replace(/\*\*/g,'').slice(0,80) || '';

    return `
      <div class="history-item" onclick="expandHistory(${idx})">
        <div class="history-item-header">
          <div class="history-cards">${handDisplay} ${item.type === 'vision' ? '📷' : '✏'}</div>
          ${action ? `<span class="action-badge badge-${cls}" style="font-size:11px">${action}</span>` : ''}
          <div class="history-date">${date}</div>
        </div>
        <div class="history-meta">Vị trí: ${item.pos || '?'} | ${item.nPlayers || '?'} players | Stack: ${item.stack || '?'} BB</div>
        ${summary ? `<div class="history-summary">${summary}...</div>` : ''}
      </div>`;
  }).join('');
}

function expandHistory(idx) {
  const item = state.history[idx];
  if (!item) return;
  alert(item.text); // Simple expand — could be a modal
}

function clearHistory() {
  if (!confirm('Xóa toàn bộ lịch sử?')) return;
  state.history = [];
  localStorage.removeItem('poker_history');
  renderHistory();
  showToast('✓ Đã xóa lịch sử');
}

// ─── Poker Table Canvas ───────────────────────────────────────
function renderPokerTable() {
  const canvas = document.getElementById('tableCanvas');
  if (!canvas) return;

  const n       = parseInt(document.getElementById('tableNumPlayers')?.value || 9);
  const myPos   = parseInt(document.getElementById('tableMyPos')?.value || 0);
  const dealer  = parseInt(document.getElementById('tableDealer')?.value || n-1);

  const dpr = window.devicePixelRatio || 1;
  const W   = canvas.parentElement.clientWidth - 32 || 480;
  const H   = Math.round(W * 0.6);
  canvas.width  = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width  = W + 'px';
  canvas.style.height = H + 'px';

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = '#0f1117';
  ctx.fillRect(0, 0, W, H);

  // Felt
  const cx = W / 2, cy = H / 2;
  const rx = W * 0.42, ry = H * 0.38;

  // Table shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  drawEllipse(ctx, cx, cy, rx + 8, ry + 8);
  ctx.fillStyle = '#1a3a25';
  ctx.fill();
  ctx.restore();

  // Rail
  drawEllipse(ctx, cx, cy, rx + 6, ry + 6);
  ctx.fillStyle = '#5c3a1e';
  ctx.fill();

  // Felt surface
  drawEllipse(ctx, cx, cy, rx, ry);
  ctx.fillStyle = '#1a4a2e';
  ctx.fill();

  // Center text
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.font = `bold ${Math.round(W*0.035)}px -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TEXAS HOLD\'EM', cx, cy);

  // Positions
  const posNames = getPosNames(n, dealer);

  for (let i = 0; i < n; i++) {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    const sx = cx + rx * 0.95 * Math.cos(angle);
    const sy = cy + ry * 0.95 * Math.sin(angle);

    const isMe     = i === myPos;
    const isDealer = i === dealer;
    const pos      = posNames[i];
    const r        = Math.round(W * 0.042);

    // Seat circle
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);

    if (isMe) {
      ctx.fillStyle = '#1d4ed8';
    } else {
      const typeColor = { BTN:'#7c3aed', SB:'#b45309', BB:'#b45309' };
      ctx.fillStyle = typeColor[pos] || '#1f2937';
    }
    ctx.fill();

    ctx.strokeStyle = isMe ? '#60a5fa' : isDealer ? '#fbbf24' : '#374151';
    ctx.lineWidth = isMe || isDealer ? 2.5 : 1;
    ctx.stroke();

    // Dealer button
    if (isDealer) {
      ctx.beginPath();
      ctx.arc(sx + r * 0.65, sy - r * 0.65, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      ctx.font = `bold ${Math.round(r*0.36)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('D', sx + r * 0.65, sy - r * 0.65);
    }

    // Seat label
    ctx.fillStyle = isMe ? '#ffffff' : '#9ca3af';
    ctx.font = `${isMe ? 'bold ' : ''}${Math.round(r * 0.5)}px -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isMe ? 'ME' : (i + 1).toString(), sx, sy);

    // Position name below
    const labelR = r * 1.7;
    const lx = cx + (rx * 0.95 + labelR) * Math.cos(angle);
    const ly = cy + (ry * 0.95 + labelR * 0.6) * Math.sin(angle);
    ctx.fillStyle = isMe ? '#60a5fa' : '#6b7280';
    ctx.font = `${isMe ? 'bold ' : ''}${Math.round(W * 0.022)}px -apple-system, sans-serif`;
    ctx.fillText(pos, lx, ly);
  }

  // Legend
  renderTableLegend(posNames, myPos);
  renderPosAdvice(posNames[myPos]);
}

function drawEllipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function getPosNames(n, dealer) {
  const allPos9 = ['BTN','SB','BB','UTG','UTG+1','MP','MP+1','HJ','CO'];
  const allPos6 = ['BTN','SB','BB','UTG','MP','CO'];
  const allPos7 = ['BTN','SB','BB','UTG','MP','HJ','CO'];
  const allPos8 = ['BTN','SB','BB','UTG','UTG+1','MP','HJ','CO'];

  const template = n === 6 ? allPos6 : n === 7 ? allPos7 : n === 8 ? allPos8 : allPos9;
  const result = [];
  for (let i = 0; i < n; i++) {
    const relPos = (i - dealer + n) % n;
    result[i] = template[relPos] || `P${relPos}`;
  }
  return result;
}

function renderTableLegend(posNames, myPos) {
  const legend = document.getElementById('posLegend');
  if (!legend) return;
  const colors = { BTN:'#7c3aed', SB:'#b45309', BB:'#b45309', ME:'#1d4ed8' };
  const unique = [...new Set(posNames)];
  legend.innerHTML = unique.map((pos, i) => {
    const color = posNames[myPos] === pos && i === posNames.indexOf(posNames[myPos])
                  ? '#1d4ed8' : colors[pos] || '#374151';
    return `<div class="legend-item">
      <div class="legend-dot" style="background:${color}"></div>
      <span>${pos}</span>
    </div>`;
  }).join('');
}

function renderPosAdvice(pos) {
  const advice = {
    BTN: '🟢 <strong>BTN — Vị trí tốt nhất!</strong> Hành động cuối sau flop. Mở 35-40% range. Steal blinds aggressively. Float và 3-bet light thường xuyên.',
    CO:  '🟢 <strong>CO — Cutoff mạnh.</strong> Mở 25-30% range. Steal thường. Chú ý 3-bet từ BTN.',
    HJ:  '🟡 <strong>HJ — Hijack khá.</strong> Mở 20-22%. Cẩn thận CO, BTN phía sau.',
    'MP+1': '🟡 <strong>MP+1 — Trung bình.</strong> Mở 16-18%. Hạn chế speculative hands.',
    MP:  '🟡 <strong>MP — Trung bình.</strong> Mở 14-16%. Tránh hands yếu.',
    'UTG+1': '🔴 <strong>UTG+1 — Early position.</strong> Mở 12-14%. Range premium-strong.',
    UTG: '🔴 <strong>UTG — Bất lợi nhất.</strong> Chỉ mở 10-12%. Tuyệt đối tight.',
    SB:  '⚠️ <strong>SB — Cẩn thận!</strong> OOP sau flop với tất cả. 3-bet or fold > call.',
    BB:  '🛡️ <strong>BB — Defend & Squeeze.</strong> Đã invest 1BB, defend rộng. Squeeze vs limpers.',
  };
  const el = document.getElementById('posAdvice');
  if (el) el.innerHTML = advice[pos] || `Vị trí ${pos}: chơi chuẩn mực.`;
}

// ─── UI Helpers ───────────────────────────────────────────────
function showLoading(msg) {
  let el = document.getElementById('loadingOverlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loadingOverlay';
    el.className = 'loading-overlay';
    el.innerHTML = `<div class="loading-spinner"></div><div class="loading-text" id="loadingText"></div>`;
    document.body.appendChild(el);
  }
  document.getElementById('loadingText').textContent = msg || 'Đang xử lý...';
  el.style.display = 'flex';
}

function hideLoading() {
  const el = document.getElementById('loadingOverlay');
  if (el) el.style.display = 'none';
}

function showToast(msg) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2800);
}


function showErrorPanel(title, detail, status) {
  const hints = {
    401: '🔑 API key sai hoặc chưa kích hoạt. Vào <b>⚙ Cài đặt</b> nhập lại key từ <a href="https://console.anthropic.com" target="_blank" style="color:#60a5fa">console.anthropic.com</a>',
    403: '🚫 API key không có quyền. Kiểm tra key có bị restricted không.',
    429: '⏳ Quá giới hạn request. Đợi vài giây rồi thử lại.',
    500: '🔧 Lỗi server Anthropic. Thử lại sau 1-2 phút.',
    0:   '🌐 Không kết nối được. Kiểm tra internet hoặc tắt VPN nếu đang dùng.',
  };
  const hint = hints[status] || hints[0];
  const panelIds = [
    ['resultPanel','resultBody','resultCards'],
    ['manualResultPanel','manualResultBody',null]
  ];
  panelIds.forEach(([pid, bid, cid]) => {
    const p = document.getElementById(pid);
    if (!p) return;
    p.style.display = 'block';
    if (cid) { const c = document.getElementById(cid); if(c) c.innerHTML = ''; }
    const body = document.getElementById(bid);
    if (body) body.innerHTML = `
      <div style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);border-radius:10px;padding:14px;margin-bottom:10px">
        <div style="color:#f87171;font-weight:700;font-size:14px;margin-bottom:6px">⚠ ${title}</div>
        ${detail ? '<div style="color:#9ca3af;font-size:12px;margin-bottom:8px;font-family:monospace">'+detail+'</div>' : ''}
        <div style="font-size:13px;line-height:1.7;color:#e5e7eb">${hint}</div>
      </div>
      <div style="font-size:12px;color:#6b7280;margin-top:8px">
        Nếu vẫn lỗi: mở DevTools (F12) → Console xem chi tiết.
      </div>`;
  });
}

// Expose to HTML onclick attributes
window.toggleSettings   = toggleSettings;
window.saveApiKey       = saveApiKey;
window.switchTab        = switchTab;
window.startCamera      = startCamera;
window.snapPhoto        = snapPhoto;
window.handleFileUpload = handleFileUpload;
window.clearImage       = clearImage;
window.analyzeImage     = analyzeImage;
window.openPicker       = openPicker;
window.closePicker      = closePicker;
window.selectRank       = selectRank;
window.selectSuit       = selectSuit;
window.confirmPick      = confirmPick;
window.analyzeManual    = analyzeManual;
window.saveToHistory    = saveToHistory;
window.saveToHistoryManual = saveToHistoryManual;
window.clearHistory     = clearHistory;
window.expandHistory    = expandHistory;
window.renderPokerTable = renderPokerTable;
