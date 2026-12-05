'use strict';

const language = (new URLSearchParams(location.search).get('lang') || navigator.language || '').toLowerCase();
const traditional = /^(zh-tw|zh-hk|zh-mo|zh-hant)(-|$)/.test(language);
const chinese = language.startsWith('zh');
const simplifiedLabels = {
  title: 'AI 载具比例',
  scope: '同一战场的街机和历史共用一套设置。',
  'area-title': '战场类型',
  ground: '陆战',
  air: '空战',
  naval: '海战',
  'mode-title': '选取方式',
  stock: '原版选取（WTOffline 默认）',
  custom: '自定义概率',
  'weights-title': '载具类别概率（%）',
  rule: '某个国家缺少的类别权重会按比例分给该国仍可用且设为正概率的类别。如果该国所有可用类别的设定概率均为零，则各可用类别平分权重。',
};
const traditionalLabels = {
  title: 'AI 載具比例',
  scope: '同一戰場的街機和歷史共用一套設定。',
  'area-title': '戰場類型',
  ground: '陸戰',
  air: '空戰',
  naval: '海戰',
  'mode-title': '選取方式',
  stock: '原版選取（WTOffline 預設）',
  custom: '自訂機率',
  'weights-title': '載具類別機率（%）',
  rule: '某個國家缺少的類別權重會按比例分給該國仍可用且設為正機率的類別。如果該國所有可用類別的設定機率均為零，則各可用類別平分權重。',
};
const text = (english, simplified, traditionalText) => traditional ? traditionalText : chinese ? simplified : english;
const classLabels = {
  light: text('Light tank', '轻坦', '輕型坦克'),
  medium: text('Medium tank / MBT', '中坦／主战坦克', '中型坦克／主力戰車'),
  heavy: text('Heavy tank', '重坦', '重型坦克'),
  destroyer: text('Tank destroyer', '坦歼', '驅逐戰車'),
  spaa: text('SPAA', '防空车', '防空車'),
  fighter: text('Fighter', '战斗机', '戰鬥機'),
  attacker: text('Attacker', '攻击机', '攻擊機'),
  bomber: text('Bomber', '轰炸机', '轟炸機'),
  coastal: text('Coastal vessels', '近岸舰艇', '近岸艦艇'),
  navalDestroyer: text('Destroyers', '驱逐舰', '驅逐艦'),
  cruiser: text('Cruisers', '巡洋舰', '巡洋艦'),
  capital: text('Battleships / battlecruisers', '战列舰／战列巡洋舰', '戰艦／戰鬥巡洋艦'),
};
if (chinese) {
  const labels = traditional ? traditionalLabels : simplifiedLabels;
  document.documentElement.lang = traditional ? 'zh-TW' : 'zh-CN';
  document.title = labels.title;
  for (const [id, label] of Object.entries(labels)) document.getElementById(id).textContent = label;
}

const form = document.querySelector('form');
const area = document.getElementById('area');
const mode = document.getElementById('mode');
const weights = document.getElementById('weights');
const percentages = document.getElementById('percentages');
const total = document.getElementById('total');
const status = document.getElementById('status');
const save = form.querySelector('button');
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname + location.search);
let ready = false;
let saving = false;
let savedSettings;
let activeArea = area.value;
let inputs = [];
const drafts = new Map();

save.textContent = text('Save selected battle type', '保存当前战场设置', '儲存目前戰場設定');
status.textContent = text('Loading settings…', '正在加载设置…', '正在載入設定…');

function updateForm() {
  const custom = form.elements.mode.value === 'custom';
  const sum = inputs.reduce((value, input) => value + Number(input.value), 0);
  area.disabled = !savedSettings || saving;
  mode.disabled = !ready || saving;
  weights.disabled = !ready || !custom || saving;
  save.disabled = !ready || saving || (custom && (sum !== 100 || inputs.some((input) => !input.validity.valid)));
  total.value = text(`Total ${sum}% / 100%`, `合计 ${sum}% / 100%`, `合計 ${sum}% / 100%`);
}

function showSettings() {
  const selection = drafts.get(activeArea) ?? savedSettings[activeArea];
  form.elements.mode.value = selection.mode;
  percentages.replaceChildren();
  inputs = Object.entries(selection.percentages).map(([kind, value]) => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.name = kind;
    input.type = 'number';
    input.min = '0';
    input.max = '100';
    input.required = true;
    input.value = value;
    label.append(classLabels[kind] ?? kind, input);
    percentages.append(label);
    return input;
  });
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
area.addEventListener('change', () => {
  drafts.set(activeArea, {
    mode: form.elements.mode.value,
    percentages: Object.fromEntries(inputs.map((input) => [input.name, input.value])),
  });
  activeArea = area.value;
  showSettings();
  if (ready) status.textContent = '';
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  const selectionMode = form.elements.mode.value;
  saving = true;
  updateForm();
  try {
    const values = selectionMode === 'custom'
      ? Object.fromEntries(inputs.map((input) => [input.name, Number(input.value)]))
      : savedSettings[activeArea].percentages;
    const result = await request({ area: activeArea, mode: selectionMode, percentages: values });
    savedSettings = result.settings;
    drafts.delete(activeArea);
    showSettings();
    status.textContent = text('Saved for the next match in this battle type.', '已保存，将在此战场的下一局生效。', '已儲存，將在此戰場的下一局生效。');
  } catch (error) {
    status.textContent = error.message;
  } finally {
    saving = false;
    updateForm();
  }
});

request().then((result) => {
  ready = result.ready;
  savedSettings = result.settings;
  showSettings();
  status.textContent = ready ? '' : text('AI mix is unavailable on this server. Check the launcher log.', '当前服务器无法应用 AI 载具比例，请查看启动器日志。', '目前伺服器無法套用 AI 載具比例，請查看啟動器紀錄。');
}).catch((error) => { status.textContent = error.message; });
