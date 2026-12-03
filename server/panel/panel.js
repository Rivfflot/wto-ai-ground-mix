'use strict';

const language = (new URLSearchParams(location.search).get('lang') || navigator.language || '').toLowerCase();
const traditional = /^(zh-tw|zh-hk|zh-mo|zh-hant)(-|$)/.test(language);
const chinese = language.startsWith('zh');
const simplifiedLabels = {
  title: 'AI 出车比例',
  scope: '陆战街机和历史共用这套设置。',
  'mode-title': '出车模式',
  stock: '原版出车（WTOffline 默认）',
  custom: '自定义概率',
  'weights-title': '车种概率（%）',
  light: '轻坦',
  medium: '中坦／主战坦克',
  heavy: '重坦',
  destroyer: '坦歼',
  spaa: '防空车',
  rule: '使用自定义概率时，某个国家缺少的车种权重会按比例分给其他可用车种。如果该国没有你所选的车种，则该国的可用车种等概率出场。',
};
const traditionalLabels = {
  title: 'AI 出車比例',
  scope: '陸戰街機和歷史共用這套設定。',
  'mode-title': '出車模式',
  stock: '原版出車（WTOffline 預設）',
  custom: '自訂機率',
  'weights-title': '車種機率（%）',
  light: '輕型坦克',
  medium: '中型坦克／主力戰車',
  heavy: '重型坦克',
  destroyer: '驅逐戰車',
  spaa: '防空車',
  rule: '使用自訂機率時，某個國家缺少的車種權重會按比例分給其他可用車種。如果該國沒有你所選的車種，則該國的可用車種等機率出場。',
};
const text = (english, simplified, traditionalText) => traditional ? traditionalText : chinese ? simplified : english;
if (chinese) {
  const labels = traditional ? traditionalLabels : simplifiedLabels;
  document.documentElement.lang = traditional ? 'zh-TW' : 'zh-CN';
  document.title = labels.title;
  for (const [id, label] of Object.entries(labels)) document.getElementById(id).textContent = label;
}

const form = document.querySelector('form');
const mode = document.getElementById('mode');
const weights = document.getElementById('weights');
const total = document.getElementById('total');
const status = document.getElementById('status');
const save = form.querySelector('button');
const inputs = Array.from(weights.querySelectorAll('input'));
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname + location.search);
let ready = false;
let saving = false;
let savedPercentages;

save.textContent = text('Save for next match', '保存并用于下一局', '儲存並用於下一局');
status.textContent = text('Loading settings…', '正在加载设置…', '正在載入設定…');

function updateForm() {
  const custom = form.elements.mode.value === 'custom';
  const sum = inputs.reduce((value, input) => value + Number(input.value), 0);
  mode.disabled = !ready || saving;
  weights.disabled = !ready || !custom || saving;
  save.disabled = !ready || saving || (custom && sum !== 100);
  total.value = text(`Total: ${sum}% / 100%`, `合计 ${sum}% / 100%`, `合計 ${sum}% / 100%`);
}

function showSettings(settings) {
  savedPercentages = settings.percentages;
  form.elements.mode.value = settings.mode;
  for (const input of inputs) input.value = settings.percentages[input.name];
  updateForm();
}

async function request(body) {
  const response = await fetch('./settings', {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (response.status === 401) throw new Error(text('Reopen the panel from the game to renew this session.', '请从游戏中重新打开面板。', '請從遊戲中重新開啟面板。'));
  if (!response.ok) throw new Error(text('The settings could not be saved or loaded.', '设置保存或读取失败。', '設定儲存或讀取失敗。'));
  return response.json();
}

form.addEventListener('input', updateForm);
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  const selectionMode = form.elements.mode.value;
  saving = true;
  updateForm();
  try {
    const percentages = selectionMode === 'custom'
      ? Object.fromEntries(inputs.map((input) => [input.name, Number(input.value)]))
      : savedPercentages;
    const result = await request({ mode: selectionMode, percentages });
    showSettings(result.settings);
    status.textContent = text('Saved. Applies to the next match.', '已保存，下局生效。', '已儲存，下局生效。');
  } catch (error) {
    status.textContent = error.message;
  } finally {
    saving = false;
    updateForm();
  }
});

request().then((result) => {
  ready = result.ready;
  showSettings(result.settings);
  status.textContent = ready ? '' : text('AI mix is unavailable on this server. Check the launcher log.', '当前服务器无法应用出车比例，请查看启动器日志。', '目前伺服器無法套用出車比例，請查看啟動器紀錄。');
}).catch((error) => { status.textContent = error.message; });
