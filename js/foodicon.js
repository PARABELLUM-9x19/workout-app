// 재료 아이콘 그리기 (순수 함수, HTML 문자열)
// 1) 3D 이모지 그림: Microsoft Fluent Emoji 3D (MIT, img/food/LICENSE), 96px webp
// 2) 맞는 이모지가 없는 재료(무·대파·양배추·두부)는 같은 느낌의 SVG
// 3) 소스·장류는 이름으로 병·통 SVG (색으로 구분: 간장 검정, 케첩 빨강 …). 토마토 케첩이 토마토로 안 보이게 이모지보다 먼저
// 4) 그 외는 이모지 글자 그대로
const F = { '☕': 'hot_beverage', '❄': 'snowflake', '🌭': 'hot_dog', '🌮': 'taco', '🌯': 'burrito', '🌰': 'chestnut', '🌱': 'seedling', '🌶': 'hot_pepper', '🌿': 'herb', '🍄': 'mushroom', '🍅': 'tomato', '🍇': 'grapes', '🍈': 'melon', '🍉': 'watermelon', '🍊': 'tangerine', '🍋': 'lemon', '🍌': 'banana', '🍍': 'pineapple', '🍎': 'red_apple', '🍏': 'green_apple', '🍐': 'pear', '🍑': 'peach', '🍒': 'cherries', '🍓': 'strawberry', '🍔': 'hamburger', '🍖': 'meat_on_bone', '🍗': 'poultry_leg', '🍘': 'rice_cracker', '🍙': 'rice_ball', '🍚': 'cooked_rice', '🍜': 'steaming_bowl', '🍝': 'spaghetti', '🍞': 'bread', '🍠': 'roasted_sweet_potato', '🍡': 'dango', '🍢': 'oden', '🍣': 'sushi', '🍤': 'fried_shrimp', '🍦': 'soft_ice_cream', '🍨': 'ice_cream', '🍩': 'doughnut', '🍪': 'cookie', '🍫': 'chocolate_bar', '🍬': 'candy', '🍮': 'custard', '🍯': 'honey_pot', '🍰': 'shortcake', '🍱': 'bento_box', '🍲': 'pot_of_food', '🍳': 'cooking', '🍵': 'teacup_without_handle', '🍷': 'wine_glass', '🍺': 'beer_mug', '🍿': 'popcorn', '🐟': 'fish', '💧': 'droplet', '🥐': 'croissant', '🥑': 'avocado', '🥒': 'cucumber', '🥓': 'bacon', '🥔': 'potato', '🥕': 'carrot', '🥖': 'baguette_bread', '🥗': 'green_salad', '🥘': 'shallow_pan_of_food', '🥚': 'egg', '🥛': 'glass_of_milk', '🥜': 'peanuts', '🥞': 'pancakes', '🥟': 'dumpling', '🥣': 'bowl_with_spoon', '🥤': 'cup_with_straw', '🥥': 'coconut', '🥦': 'broccoli', '🥨': 'pretzel', '🥩': 'cut_of_meat', '🥪': 'sandwich', '🥫': 'canned_food', '🥬': 'leafy_green', '🥭': 'mango', '🥯': 'bagel', '🦀': 'crab', '🦐': 'shrimp', '🦑': 'squid', '🦞': 'lobster', '🦪': 'oyster', '🧀': 'cheese_wedge', '🧁': 'cupcake', '🧃': 'beverage_box', '🧄': 'garlic', '🧅': 'onion', '🧇': 'waffle', '🧈': 'butter', '🧋': 'bubble_tea', '🧺': 'basket', '🫐': 'blueberries', '🫑': 'bell_pepper', '🫒': 'olive', '🫓': 'flatbread', '🫘': 'beans', '🫙': 'jar', '🫚': 'ginger_root', '🫛': 'pea_pod', '🌽': 'ear_of_corn', '🌾': 'sheaf_of_rice', '🍆': 'eggplant', '🍕': 'pizza', '🍶': 'sake', '💪': 'flexed_biceps', '🥝': 'kiwi_fruit', '🧂': 'salt', '🧊': 'ice' };
const k = (e) => String(e ?? '').replace(/\ufe0f/g, '');
export const has3d = (e) => !!F[k(e)];
export const emojiIcon = (e) => (F[k(e)] ? `<img class="ico3d" src="img/food/${F[k(e)]}.webp" alt="" loading="lazy">` : String(e ?? ''));

const svg = (body) => `<svg class="ico3d" viewBox="0 0 40 40" aria-hidden="true">${body}</svg>`;
const VEG = [
  [/^(조선|월동|다발)?무$/, '<path d="M20 12c-2-5-6-8-9-8 1 4 4 7 8 9zM20 12c1-6 4-9 8-10 0 5-3 9-7 11z" fill="#4caf50"/><path d="M20 12c-1-5 0-8 1-10 2 3 1 7-1 10z" fill="#66bb6a"/><path d="M13 14c0-2 14-2 14 0l-3 19c-1 4-7 4-8 0z" fill="#f4f2ea"/><path d="M13 14c0-2 14-2 14 0l-1 6c-4 1-8 1-12 0z" fill="#cde6a8"/><rect x="16" y="17" width="2" height="14" rx="1" fill="#fff" opacity=".6"/>'],
  [/^(대파|쪽파|실파|파)$/, '<path d="M9 34l14-20 3 2-14 20z" fill="#f4f2ea"/><path d="M23 14l9-11 2 1-8 13z" fill="#43a047"/><path d="M24 15l12-6 1 2-11 7z" fill="#66bb6a"/><path d="M21 13l4-11 2 1-3 12z" fill="#2e7d32"/><path d="M8 35l2 1-1 2-2-1z" fill="#d7ccb0"/>'],
  [/두부/, '<path d="M8 15l6-5h18l-6 5z" fill="#fffdf7"/><path d="M26 15l6-5v17l-6 5z" fill="#d9d3c4"/><rect x="8" y="15" width="18" height="17" rx="1.5" fill="#f1ece0"/>'],
  [/양배추/, '<circle cx="20" cy="21" r="14" fill="#a5d36f"/><path d="M8 20c4-8 20-8 24 0-6-4-18-4-24 0z" fill="#7cb342"/><path d="M20 8c-6 4-7 20 0 27M20 8c6 4 7 20 0 27" fill="none" stroke="#e6f3c8" stroke-width="1.6"/><circle cx="20" cy="21" r="4" fill="#d4ea9c"/>'],
];
// 병(몸통·라벨·뚜껑 색) / 통(몸통·띠·뚜껑 색)
const bottle = (a, b, c) => svg(`<rect x="15.5" y="2" width="9" height="6" rx="1.5" fill="${c}"/><rect x="17" y="7" width="6" height="6" fill="${a}"/><rect x="10.5" y="11" width="19" height="27" rx="6.5" fill="${a}"/><rect x="10.5" y="20" width="19" height="10" fill="${b}"/><rect x="13.5" y="14" width="2.6" height="20" rx="1.3" fill="#fff" opacity=".35"/>`);
const tub = (a, b, c) => svg(`<rect x="7" y="13" width="26" height="22" rx="5" fill="${a}"/><rect x="7" y="20" width="26" height="8" fill="${b}"/><rect x="5.5" y="8" width="29" height="7" rx="2.5" fill="${c}"/><rect x="10" y="17" width="2.6" height="15" rx="1.3" fill="#fff" opacity=".3"/>`);
const SAUCE = [
  [/마요/, () => bottle('#f6f1e3', '#2f6fd6', '#e8483b')],
  [/케첩|케찹/, () => bottle('#d6332a', '#ffe082', '#d6332a')],
  [/굴소스/, () => bottle('#3a2418', '#c79a3b', '#c0392b')],
  [/불닭/, () => bottle('#1d1d1d', '#e53935', '#e53935')],
  [/연두/, () => bottle('#3d2a1c', '#7cc36a', '#2e7d32')],
  [/간장|쯔유|츠유/, () => bottle('#1b1410', '#c0392b', '#c0392b')],
  [/액젓|까나리/, () => bottle('#7a4a1c', '#f2d29b', '#2c3e50')],
  [/참기름|들기름/, () => bottle('#a8741c', '#f6e3b4', '#c0392b')],
  [/매실|청$/, () => bottle('#cfa64a', '#2e7d32', '#2e7d32')],
  [/식초/, () => bottle('#f3e7b0', '#d35400', '#d35400')],
  [/물엿|올리고당|조청|시럽/, () => bottle('#e0a23a', '#fff3d6', '#8d5a1f')],
  [/드레싱/, () => bottle('#efe3c2', '#5d8a3a', '#5d8a3a')],
  [/(초)?고추장/, () => tub('#c8342b', '#7a1d17', '#2c7a3f')],
  [/쌈장/, () => tub('#7a4a2a', '#e9b44c', '#2c7a3f')],
  [/된장|토장|청국장/, () => tub('#6a4426', '#f2d29b', '#8d1f1f')],
  [/고춧가루|고추가루/, () => tub('#c0392b', '#ffffff', '#c0392b')],
  [/설탕/, () => tub('#f5f5f0', '#4795ff', '#4795ff')],
  [/잼/, () => tub('#7b2d5b', '#f6d3e4', '#e0e0e0')],
  [/소스/, () => bottle('#e0802f', '#ffffff', '#2f9e5a')],
];

// name: 재료 이름, emoji: 칸 분류에서 나온(또는 내가 고른) 이모지, chosen: 내가 직접 고른 이모지면 그대로
export function foodIcon(name, emoji, chosen = false) {
  const n = String(name ?? '').replace(/\s/g, '');
  if (!chosen) {
    for (const [re, body] of VEG) if (re.test(n)) return svg(body);
    for (const [re, f] of SAUCE) if (re.test(n)) return f();
  }
  return emojiIcon(emoji);
}
