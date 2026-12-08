/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Хэвлэлийн нэмэлт бүтээгдэхүүнүүд (2-р багц): албан бланк, дугтуй, хуанли, ID карт/бэйж, тамганы карт,
// бүтээгдэхүүний шошго, тасалбар, үнийн шошго, сэтгүүл/номын хавтас, нэхэмжлэх маягт, сугалаа, тамга/тэмдэг,
// кассын баримт, тэмдэглэлийн дэвтэр, ширээний пайз, ширээний карт, ил захидал, мэндчилгээ, хурим, баннер …
// layouts байхгүй ангилал нь gen.js-ийн ерөнхий загварчлалуудыг ашиглана.
// Хэвлэлийн загварууд мм-ээр (g.mm) байрлана: үсэг ≥ 7pt (g.pt), чухал агуулга аюулгүй бүс (g.safe) дотор.
import { codeLayer } from '../codes.js';

export const MN_MONTHS = ['НЭГДҮГЭЭР САР', 'ХОЁРДУГААР САР', 'ГУРАВДУГААР САР', 'ДӨРӨВДҮГЭЭР САР', 'ТАВДУГААР САР', 'ЗУРГААДУГААР САР', 'ДОЛДУГААР САР', 'НАЙМДУГААР САР', 'ЕСДҮГЭЭР САР', 'АРАВДУГААР САР', 'АРВАН НЭГДҮГЭЭР САР', 'АРВАН ХОЁРДУГААР САР'];
export const MN_WD = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];
const Y = new Date().getFullYear() + 1;
// нийтийн амралтын өдрүүд (сар 0-с): Шинэ жил, Эмэгтэйчүүдийн баяр, Хүүхдийн баяр, Наадам, БНМАУ тунхагласан өдөр, Тусгаар тогтнол
export const MN_HOLIDAYS = { 0: [1], 2: [8], 5: [1], 6: [11, 12, 13, 14, 15], 10: [26], 11: [29] };
const HOL_NOTE = ['1/1 — Шинэ жил · Цагаан сар билгийн тооллоор (тухайн оны огноог шалгана уу)', 'Цагаан сар — билгийн тооллоор жил бүр өөр (огноог шалгана уу)', '3/8 — Олон улсын эмэгтэйчүүдийн өдөр', '', '', '6/1 — Олон улсын хүүхдийн баяр', '7/11–15 — Үндэсний их баяр наадам', '', '', '', '11/26 — Бүгд Найрамдах Улс тунхагласан өдөр · Чингис хааны өдөр билгийн тооллоор', '12/29 — Үндэсний эрх чөлөө, тусгаар тогтнолоо сэргээсэн өдөр'];
// EAN-13 шалгах орон
const ean13 = (d12) => d12 + ((10 - ([...d12].reduce((a, x, i) => a + +x * (i % 2 ? 3 : 1), 0) % 10)) % 10);

export const PRINT2_CATS = [
  { id: 'letterhead', g: 'prt', name: 'Албан бланк', tags: ['print'], size: 'lh_a4', sizes: ['lh_a4', 'lh_letter'], layouts: ['lhTop', 'lhSide'], copy: [
    { k: 'Албан бичиг', h: 'Хамтран ажиллах тухай', s: 'Албан бичгийн үндсэн агуулгыг энд бичнэ.' },
    { k: 'Үнийн санал', h: 'Үнийн санал хүргүүлэх тухай', s: 'Албан бичгийн үндсэн агуулгыг энд бичнэ. Хавсралт: __ хуудас.' },
  ] },
  { id: 'envelope', g: 'prt', name: 'Дугтуй', tags: ['print'], size: 'env_dl', sizes: ['env_dl', 'env_dlw', 'env_c5', 'env_c4', 'env_c6', 'env_10'], layouts: ['envClassic', 'envBand', 'envWindow'], copy: [{ k: 'Хэнд' }, { k: 'Хэнд / To' }] },
  { id: 'calendar', g: 'prt', name: 'Хуанли', tags: ['print'], size: 'a3', sizes: ['a3', 'a4', 'cal_a2', 'cal_desk', 'cal_desk_s', 'cal_wall'], layouts: ['calPhoto', 'calGrid', 'calYear'], copy: [...Array(12)].map((_, i) => ({ mo: i, y: Y, h: MN_MONTHS[i], s: ['Шинэ оны мэнд', 'Цагаан сар', 'Эмэгтэйчүүдийн баяр', 'Хаврын цэцэг', 'Ногоон зун', 'Хүүхдийн баяр', 'Наадам', 'Аялал', 'Хичээлийн шинэ жил', 'Намар', 'Алтан намар', 'Шинэ он ирлээ'][i], ...(i === 0 ? { yr: 1 } : {}) })) },
  { id: 'idcard', g: 'prt', name: 'ID карт · Бэйж', tags: ['print'], size: 'cr80', sizes: ['cr80', 'cr80_v', 'badge'], layouts: ['idCard'], pair: { '*': 'idBack' }, shapes: ['round'], copy: [
    { k: 'АЖИЛТНЫ ҮНЭМЛЭХ', nm: 'Б. Болд', ti: 'Гүйцэтгэх захирал', dep: 'Удирдлагын алба', n: 'No. 0001' },
    { k: 'АЖИЛТНЫ ҮНЭМЛЭХ', nm: 'Д. Сараа', ti: 'Борлуулалтын менежер', dep: 'Борлуулалтын алба', n: 'No. 0024' },
    { k: 'ЗОЧНЫ КАРТ', nm: 'Г. Тэмүүлэн', ti: 'Зочин', dep: 'Түр нэвтрэх эрх', n: 'No. 0007' },
    { k: 'ОРОЛЦОГЧ', nm: 'Э. Анужин', ti: 'Хурлын оролцогч', dep: 'Бизнес форум 2026', n: 'No. 0112' },
  ] },
  { id: 'loyalty', g: 'prt', name: 'Тамганы карт · Урамшуулал', tags: ['print'], size: 'bcard', sizes: ['bcard', 'loyalty', 'bc_eu'], layouts: ['lyFront'], pair: { '*': 'lyStamp' }, shapes: ['round', 'rect'], copy: [
    { h: '10 дахь нь үнэгүй', s: 'Худалдан авалт бүрт тамга дарна', n: 10 }, { h: '6 дахь кофе бэлэг', s: 'Кофе бүрт нэг тамга', n: 6 }, { h: '8 дахь үйлчилгээ 50%', s: 'Үйлчилгээ бүрт тамга', n: 8 },
  ] },
  { id: 'label', g: 'prt', name: 'Бүтээгдэхүүний шошго', tags: ['print'], size: 'lb_bottle', sizes: ['lb_bottle', 'lb_roll', 'st_rect', 'sticker'], layouts: ['lbProduct'], shapes: ['rect', 'round', 'ellipse'], copy: [
    { k: 'Байгалийн', h: 'Зөгийн бал', s: 'Хангайн цэцгийн', w: '500 г', i: '100% цэвэр зөгийн бал', st: '5–25°C, нарны шууд тусгалаас хол' },
    { k: 'Гар хийц', h: 'Үхрийн махан шөл', s: 'Бэлэн хоол', w: '350 мл', i: 'үхрийн мах, төмс, лууван, сонгино, давс', st: 'хөргөгчинд 2–6°C' },
    { k: 'Рашаан', h: 'Ундны ус', s: 'Байгалийн эх үүсвэр', w: '1.5 л', i: 'Ca 12, Mg 4, Na 8 мг/л', st: 'сэрүүн, хуурай газар' },
  ] },
  { id: 'ticket', g: 'prt', name: 'Тасалбар', tags: ['print', 'event'], size: 'ticket', sizes: ['ticket', 'tk_150', 'tk_180', 'tk_200'], layouts: ['tkEvent'], shapes: ['ticket', 'rect'], copy: [
    { k: 'Концерт', h: 'Хаврын аялгуу', s: '2026.05.20 · 19:00 · Төрийн филармони', d: '2026.05.20 · 19:00', n: 'No. 000124', p: '50,000₮', r: '4', st: '12' },
    { k: 'Үзэсгэлэн', h: 'Монгол брэнд 2026', s: 'Буянт-Ухаа · 10:00–18:00', d: '2026.09.12 · 10:00', n: 'No. 004512', p: 'VIP', r: '—', st: '—' },
    { k: 'Тэмцээн', h: 'Сагсан бөмбөг · Финал', s: 'Спорт ордон · 18:00', d: '2026.04.18 · 18:00', n: 'No. 000318', p: '30,000₮', r: '4', st: '12' },
  ] },
  { id: 'pricetag', g: 'prt', name: 'Үнийн шошго · Тавиурын карт', tags: ['print'], size: 'pricetag', sizes: ['pricetag', 'bcard', 'a6'], layouts: ['ptTag'], copy: [
    { h: 'Ноолууран цамц', s: '100% ноолуур · M, L, XL', p: '189,000₮', o: '249,000₮', u: '1 ширхэг', sku: '100245' }, { h: 'Кофе Арабика 250г', s: 'Шинэхэн шарсан', p: '32,000₮', u: '128,000₮/кг', sku: '200310' }, { h: 'Ухаалаг цаг', s: '2 жилийн баталгаа', p: '459,000₮', o: '529,000₮', u: '1 ширхэг', sku: '300777' },
  ] },
  { id: 'magcover', g: 'prt', name: 'Сэтгүүл · Каталогийн нүүр', tags: ['print'], size: 'a4', sizes: ['a4', 'a5', 'fl_letter'], layouts: ['mgCover'], copy: [
    { k: 'ДУГААР 12', h: 'BUSINESS', s: 'Монголын шилдэг 50 брэнд', l: ['Залуу бизнес эрхлэгчдийн түүх', 'Маркетингийн 2027 оны чиг хандлага', 'Ярилцлага: Амжилтын нууц'] },
    { k: 'КАТАЛОГ 2026', h: 'Шинэ цуглуулга', s: 'Намар · Өвөл', l: ['120+ шинэ бүтээгдэхүүн', 'Онцгой хямдрал', 'Захиалгын заавар'] },
  ] },
  { id: 'bookcover', g: 'prt', name: 'Номын хавтас', tags: ['print'], size: 'a5', sizes: ['a5', 'pb_a4p', 'fl_half'], layouts: ['bkCover'], pair: { '*': 'bkBack' }, copy: [
    { h: 'Цагийн хүрд', s: 'Роман', a: 'Б. Батбаяр', b: 'Цаг хугацааны хүрдэнд эргэлдэх гурван үеийн хувь заяаг өгүүлэх энэхүү роман нь уншигчийг нүүдэлчдийн ертөнцөөр аялуулна.' },
    { h: 'Маркетингийн 100 зөвлөгөө', s: 'Гарын авлага', a: 'Д. Сарнай', b: 'Жижиг, дунд бизнес эрхлэгчдэд зориулсан практик зөвлөгөө, бодит жишээ, хэрэгжүүлэх алхмуудыг нэг дор.' },
    { h: 'Монгол нутгийн домог', s: 'Хүүхдийн ном', a: 'Г. Мөнх', b: 'Уул ус, амьтдын тухай эртний домгуудыг хүүхдэд ойлгомжтой, өнгөлөг зурагтайгаар хүргэж байна.' },
  ] },
  { id: 'bookwrap', g: 'prt', name: 'Номын бүтэн хавтас · Ар, нуруу, нүүр', tags: ['print'], size: 'bk_wrap_a5', sizes: ['bk_wrap_a5', 'bk_wrap_b5', 'bk_wrap_a4'], layouts: ['bkWrap'], copy: [
    { h: 'Цагийн хүрд', s: 'Роман', a: 'Б. Батбаяр', b: 'Цаг хугацааны хүрдэнд эргэлдэх гурван үеийн хувь заяаг өгүүлэх энэхүү роман нь уншигчийг нүүдэлчдийн ертөнцөөр аялуулна.' },
    { h: 'Маркетингийн 100 зөвлөгөө', s: 'Гарын авлага', a: 'Д. Сарнай', b: 'Жижиг, дунд бизнес эрхлэгчдэд зориулсан практик зөвлөгөө, бодит жишээ, хэрэгжүүлэх алхмуудыг нэг дор.' },
  ] },
  { id: 'form', g: 'prt', name: 'Нэхэмжлэх · Маягт', tags: ['print'], size: 'a4', sizes: ['a4', 'a5'], layouts: ['fmInvoice', 'fmExpense', 'fmOrder'], copy: [
    { h: 'НЭХЭМЖЛЭХ', n: 'No. 0001', inv: 1 }, { h: 'ЗАРЛАГЫН БАРИМТ', n: 'No. 0001', exp: 1 }, { h: 'АЖЛЫН ЗАХИАЛГА', n: 'No. 0001', ord: 1 }, { h: 'ҮНИЙН САНАЛ', n: 'No. 0001', inv: 1, q: 1 },
  ] },
  { id: 'receipt', g: 'prt', name: 'Кассын баримт · Захиалгын хуудас', tags: ['print'], size: 'a6', sizes: ['a6', 'a5', 'a5_l'], layouts: ['rcCash', 'rcOrder'], copy: [
    { h: 'КАССЫН ОРЛОГЫН БАРИМТ', p: 'Тушаагч', n: 'No. 0001', cash: 1 }, { h: 'КАССЫН ЗАРЛАГЫН БАРИМТ', p: 'Хүлээн авагч', n: 'No. 0001', cash: 1 }, { h: 'ЗАХИАЛГЫН ХУУДАС', n: 'No. 0001', ord: 1 },
  ] },
  { id: 'raffle', g: 'prt', name: 'Сугалаа · Дугаартай тасалбар', tags: ['print', 'event'], size: 'tk_150', sizes: ['tk_150', 'rf_100'], layouts: ['rfColor', 'rfFrame'], copy: [
    { k: 'СУГАЛАА', h: 'Шинэ жилийн их сугалаа', s: 'Тэргүүн шагнал: ухаалаг утас · 50 хүнд бэлэг', d: 'Тохирол: 2026.12.28 · 18:00', p: '5,000₮', n: 'No. 0001' },
    { k: 'АЗЫН СУГАЛАА', h: 'Хүүхдийн баярын сугалаа', s: 'Шагнал: унадаг дугуй, тоглоом', d: 'Тохирол: 2026.06.01 · 12:00', p: '2,000₮', n: 'No. 0001' },
    { k: 'ХАНДИВЫН СУГАЛАА', h: 'Сайн үйлсийн аян', s: 'Орлого асрамжийн газрын хүүхдүүдэд', d: 'Тохирол: 2026.10.15 · 15:00', p: '10,000₮', n: 'No. 0001' },
  ] },
  // vary: тамга нь албан хөх өнгө, байгууллагын нэр/РД-гээр зурагдах тул палитр/фонт/бичвэрээр ялгарахгүй — давхардсан хувилбар гаргахгүй
  { id: 'stamp', g: 'prt', name: 'Тамга · Тэмдэг', tags: ['print'], size: 'stp_r40', sizes: ['stp_r40', 'stp_r45', 'stp_60x20'], layouts: ['smRound', 'stSeal'], vary: ['lay'], copy: [{ k: 'Тамга', h: 'Байгууллагын тамга' }, { k: 'Тэмдэг', h: 'Албан тэмдэг' }] },
  { id: 'notepad', g: 'prt', name: 'Тэмдэглэлийн дэвтэр', tags: ['print'], size: 'a5', sizes: ['a5', 'a6', 'np_small', 'np_large'], layouts: ['npLined', 'npTodo'], copy: [
    { k: 'Тэмдэглэл', h: 'Тэмдэглэл', note: 1 }, { k: 'Уулзалт', h: 'Уулзалтын тэмдэглэл', note: 1 }, { k: 'Хийх ажил', h: 'Хийх ажлын жагсаалт', todo: 1 },
  ] },
  { id: 'nameplate', g: 'prt', name: 'Ширээний пайз', tags: ['print', 'event'], size: 'tent_210', sizes: ['tent_210', 'tent_a4'], layouts: ['ntName', 'ntBand'], copy: [
    { nm: 'Б. Болд', ti: 'Гүйцэтгэх захирал' }, { nm: 'Д. Сараа', ti: 'Илтгэгч' }, { nm: 'Г. Тэмүүлэн', ti: 'Төлөөлөгч · Бизнес форум 2026' },
  ] },
  { id: 'tabletent', g: 'prt', name: 'Ширээний карт', tags: ['print', 'product'], size: 'tabletent', sizes: ['tabletent', 'a6'], copy: [
    { k: 'Өнөөдрийн санал', h: 'Шинэ амтлаг', s: 'Захиалгаа ширээн дээрээс өгнө үү', c: 'QR-аар меню', n: '-15%' }, { k: 'Wi-Fi', h: 'Үнэгүй интернэт', s: 'Нууц үг: coffee2026', c: 'Тавтай морил', n: 'Wi-Fi' },
  ] },
  { id: 'rackcard', g: 'prt', name: 'Рак карт · Танилцуулга', tags: ['print', 'list'], size: 'rack', sizes: ['rack', 'dl'], copy: [
    { k: 'Аялал', h: 'Хөвсгөл нуур', s: '3 өдөр 2 шөнө', c: 'Захиалах', l: ['Тээвэр', 'Буудал', '3 хоол', 'Хөтөч'], n: '890,000₮' },
    { k: 'Эмнэлэг', h: 'Шүдний эмнэлэг', s: 'Гэр бүлийн шүдний эмч', c: 'Цаг авах', l: ['Үзлэг', 'Цэвэрлэгээ', 'Ломбо', 'Гажиг засал'], n: 'Үнэгүй үзлэг' },
  ] },
  { id: 'postcard', g: 'prt', name: 'Ил захидал', tags: ['print'], size: 'pc_4x6', sizes: ['pc_4x6', 'pc_5x7', 'a6'], copy: [
    { k: 'Мэндчилгээ', h: 'Улаанбаатараас мэнд хүргэе', s: 'Сайхан дурсамж', c: 'Mongolia', n: '2026' }, { k: 'Аялал', h: 'Говийн гайхамшиг', s: 'Хонгорын элс', c: 'Visit Mongolia', n: '★' },
  ] },
  { id: 'greeting', g: 'prt', name: 'Мэндчилгээний карт', tags: ['print', 'event'], size: 'inv_5x7', sizes: ['inv_5x7', 'inv_sq', 'inv_130', 'inv_150', 'a6'], shapes: ['rect', 'round', 'arch'], copy: [
    { k: 'Төрсөн өдөр', h: 'Төрсөн өдрийн мэнд хүргэе!', s: 'Аз жаргал, амжилт хүсье', c: 'Хайраар', n: '🎂' }, { k: 'Цагаан сар', h: 'Сар шинийн мэнд!', s: 'Мэнд амар сайхан шинэлж байна уу', c: 'Гэр бүлээрээ', n: '2027' }, { k: 'Шинэ он', h: 'Шинэ оны мэнд!', s: 'Шинэ онд шинэ амжилт', c: 'Баярын мэнд', n: '2027' },
  ] },
  { id: 'wedding', g: 'prt', name: 'Хуримын урилга', tags: ['print', 'event'], size: 'inv_5x7', sizes: ['inv_5x7', 'inv_sq', 'inv_fold', 'inv_130', 'inv_150'], shapes: ['arch', 'rect', 'scallop', 'round'], pal: ['gold', 'cream', 'rose', 'navy'], copy: [
    { k: 'Хуримын урилга', h: 'Тэмүүлэн & Анужин', s: '2026.08.08 · 17:00 · Шангри-Ла', c: 'Хүрэлцэн ирнэ үү', n: '♥' }, { k: 'Save the date', h: 'Билгүүн & Сарнай', s: '2026 оны 9-р сарын 12', c: 'Баярыг хамтдаа', n: '12.09' },
  ] },
  { id: 'banner', g: 'prt', name: 'Винил баннер · Хаяг', tags: ['print', 'product', 'event'], size: 'bn_3x6', sizes: ['bn_3x6', 'bn_2x4', 'bn_2x6', 'vb_2x1', 'vb_3x1', 'vb_3x2', 'yard_24', 'aframe', 'window'], copy: [
    { k: 'Нээлт', h: 'Их нээлт — 30% хямдрал', s: 'Энэ бямба гарагт', c: 'Хүрэлцэн ирээрэй', n: '-30%' }, { k: 'Ажлын байр', h: 'Бид ажилтан авна', s: 'Борлуулагч, нярав, жолооч', c: 'Залгах', n: 'HIRING' }, { k: 'Түрээс', h: 'Оффис түрээслэнэ', s: '120м² · хотын төвд', c: 'Холбогдох', n: 'FOR RENT' },
  ] },
  { id: 'coaster', g: 'prt', name: 'Аяганы дэвсгэр · Ширээний дэвсгэр', tags: ['print'], size: 'coaster_r', sizes: ['coaster_r', 'coaster_s', 'placemat'], shapes: ['ellipse', 'round', 'scallop'], copy: [
    { k: 'Coffee', h: 'Кофе цаг', s: 'Тайван мөч', c: 'Since 2020', n: '☕' }, { k: 'Bar', h: 'Cheers!', s: 'Найзуудтайгаа', c: 'Happy hour 18–20', n: '🍻' },
  ] },
  { id: 'apparel', g: 'prt', name: 'Футболк · Цүнх · Аяганы хэвлэл', tags: ['print'], size: 'tshirt', sizes: ['tshirt', 'tote', 'mug', 'cap'], copy: [
    { k: 'Team', h: 'Хамтдаа хүчтэй', s: 'Компанийн спорт өдөрлөг 2026', c: 'Team Spirit', n: '2026' }, { k: 'Mongolia', h: 'Монгол бахархал', s: 'Proud to be Mongolian', c: 'Since 1206', n: '1206' },
  ] },
];

export function print2Layouts({ stack, G, P2, alpha, on, solid }) {
  const L = {};
  const info = (g) => {
    const B = g.ctx.brand || {}, name = g.ctx.brandName || B.name || 'Компанийн нэр';
    return { phone: g.ctx.phone || '+976 9911 2233', web: g.ctx.web || 'www.company.mn', email: g.ctx.email || 'info@company.mn', addr: g.ctx.address || 'Улаанбаатар хот, Сүхбаатар дүүрэг', name, legal: B.legalName || (/ХХК|ТББ|ХК$|ХЗХ|ТӨХК/.test(name) ? name : `${name} ХХК`), reg: g.ctx.regNo || B.regNo || '1234567', bank: g.ctx.bankName || B.bankName || 'Хаан банк', acct: g.ctx.bankAccount || B.bankAccount || '5000 123 456' };
  };
  const T = (b, g, o) => b.text({ family: g.F.b, weight: 500, color: g.P.ink, ...o });
  const lum0 = (c) => { const m = String(c).match(/#([0-9a-f]{6})/i); if (!m) return 0.3; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const ink = (bg) => (lum0(bg) > 0.55 ? '#151515' : '#FFFFFF');
  const head = (b, g, text, x, y, w, max, min = 24, lines = 2, o = {}) => b.fit({ text, x, y, w, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.05, color: g.P.ink, name: 'Гарчиг', ...o }, max, min, lines);
  // хэвлэлийн нэгжүүд: S(n) — n pt (≥7), M(v) — v мм; z — жижиг хэмжээнээс томруулах коэффициент
  const SZ = (g, z = 1) => (n) => g.pt(Math.max(7.25, n * z)); // 7.25: бүхэлчлэлийн дараа ≥ 7pt
  const MZ = (g, z = 1) => (v) => g.mm(v * z);
  const hair = (g, k = 0.25) => Math.max(1.2, g.mm(k));
  const hasLogo = (g) => !!(g.ctx.logo || g.ctx.logoLight);
  // цагаан дэвсгэр дээр уншигдах бараан өргөлт өнгө
  const deep = (P, fb = '#1F3A5F') => [P.a1, P.a2, P.ink].map((c) => solid(c, '')).find((c) => c && lum0(c) < 0.5) || fb;
  const estW = (t, s, k = 0.55) => String(t).length * s * k;
  const dashH = (b, x, y, w, th, c, d, gp, name = 'Тасархай шугам') => { const o = []; for (let s = x; s < x + w - 0.5; s += d + gp) o.push(b.rect(s, y, Math.min(d, x + w - s), th, c, { name })); return o; };
  const dashV = (b, x, y, h, th, c, d, gp, name = 'Тасархай шугам') => { const o = []; for (let s = y; s < y + h - 0.5; s += d + gp) o.push(b.rect(x, s, th, Math.min(d, y + h - s), c, { name })); return o; };
  const dashBox = (b, x, y, w, h, th, c, d, gp, name) => [...dashH(b, x, y, w, th, c, d, gp, name), ...dashH(b, x, y + h - th, w, th, c, d, gp, name), ...dashV(b, x, y, h, th, c, d, gp, name), ...dashV(b, x + w - th, y, h, th, c, d, gp, name)];
  // "Шошго: ______" бөглөх мөр (шошгоны ард доогуур зураас)
  const field = (b, g, ls, label, x, y, w, size, o = {}) => {
    const t = T(b, g, { text: label, x, y, w, size, color: o.color || '#1A1A1A', weight: o.weight || 500, name: o.name || 'Талбар' });
    const lw = estW(label, size, o.weight >= 700 ? 0.62 : 0.58) + g.mm(1.2);
    ls.push(t); if (lw < w - g.mm(4)) ls.push(b.rect(x + lw, y + size * 1.02, w - lw, hair(g), o.line || '#8A8A8A', { name: 'Бөглөх мөр' }));
    return y + t._h;
  };
  // дугуйн дээрх бичвэр: үсэг бүр тусдаа, эргүүлсэн давхарга
  const ring = (b, g, text, cx, cy, r, size, color, name = 'Чимэглэл · тойрог бичвэр') => {
    const ch = [...text], n = ch.length, out = [];
    ch.forEach((c, k) => { if (c === ' ') return; const ang = (k / n) * 360, rad = (ang * Math.PI) / 180, px = cx + r * Math.sin(rad), py = cy - r * Math.cos(rad), w = size * 1.3; const t = T(b, g, { text: c, x: px - w / 2, y: py - size / 2, w, size, lh: 1, weight: 800, align: 'center', color, name }); if (ang) t.rot = Math.round(ang * 10) / 10; out.push(t); });
    return out;
  };
  // вектор бэлгийн хайрцаг (emoji-гийн оронд)
  const gift = (b, x, y, s, c1, c2) => [b.rect(x + s * 0.1, y + s * 0.44, s * 0.8, s * 0.5, c1, { radius: s * 0.04, name: 'Бэлэг' }), b.rect(x + s * 0.04, y + s * 0.3, s * 0.92, s * 0.16, c1, { radius: s * 0.04, name: 'Бэлэг' }), b.rect(x + s * 0.44, y + s * 0.3, s * 0.12, s * 0.64, c2, { name: 'Бэлэг' }), b.ell(x + s * 0.2, y + s * 0.08, s * 0.28, s * 0.22, 'none', { stroke: c1, strokeW: s * 0.07, name: 'Бэлэг' }), b.ell(x + s * 0.52, y + s * 0.08, s * 0.28, s * 0.22, 'none', { stroke: c1, strokeW: s * 0.07, name: 'Бэлэг' })];
  // тамга дарах дугуй хүрээ ("Т.Т.")
  const seal = (b, g, x, y, d, S) => { const t = T(b, g, { text: 'Т.Т.', x, y: 0, w: d, size: S(9), weight: 700, align: 'center', color: '#9A9A9A', name: 'Тамганы байр' }); t.y = y + (d - t._h) / 2; return [b.ell(x, y, d, d, 'none', { stroke: '#B8B8B8', strokeW: hair(g), name: 'Тамганы хүрээ' }), t]; };

  // ================= АЛБАН БЛАНК (MNS 5140: зүүн 30, баруун 15, дээд/доод 20 мм) =================
  const lhRest = (b, g, ls, y, x0, x1, a) => {
    const { H, C } = g, M = g.mm, S = SZ(g), cw = x1 - x0, i = info(g), dk = '#1A1A1A', mu = '#5A5A5A', lw = cw * 0.5, rx = x0 + cw * 0.56, rw = x1 - rx;
    const r1 = T(b, g, { text: '______ оны ___ сарын ___-ны өдөр', x: x0, y, w: lw, size: S(9), color: dk, name: 'Огноо' });
    const r2 = T(b, g, { text: 'Дугаар: ________', x: x0, y: r1.y + r1._h + M(1.6), w: lw, size: S(9), color: dk, name: 'Бичгийн дугаар' });
    const r3 = T(b, g, { text: 'Танай ______-ны ______-т', x: x0, y: r2.y + r2._h + M(1.6), w: lw, size: S(9), color: dk, name: 'Хариу' });
    const r4 = T(b, g, { text: 'Улаанбаатар хот', x: x0, y: r3.y + r3._h + M(1.6), w: lw, size: S(8.5), color: mu, name: 'Газар' });
    ls.push(r1, r2, r3, r4);
    const ad = T(b, g, { text: 'ХҮЛЭЭН АВАГЧ', x: rx, y, w: rw, size: S(7.5), weight: 700, ls: 0.1, color: mu, name: 'Хүлээн авагч' }); ls.push(ad);
    let ay = y + ad._h + M(6.5); for (let j = 0; j < 3; j++, ay += M(7)) ls.push(b.rect(rx, ay, rw, hair(g), '#9A9A9A', { name: 'Хаягийн мөр' }));
    const sub = T(b, g, { text: C.h, x: x0, y: Math.max(r4.y + r4._h, ay - M(7)) + M(9), w: lw, size: S(10), weight: 700, color: dk, name: 'Гарчиг' }); ls.push(sub);
    ls.push(T(b, g, { text: C.s, x: x0, y: sub.y + sub._h + M(7), w: cw, size: S(10.5), lh: 1.5, color: '#C4C4C4', name: 'Үндсэн хэсэг' }));
    const sy = H - M(36), sg = T(b, g, { text: 'ГҮЙЦЭТГЭХ ЗАХИРАЛ', x: x0, y: sy, w: cw * 0.4, size: S(9.5), weight: 700, color: dk, name: 'Албан тушаал' });
    ls.push(sg, b.rect(x0 + cw * 0.42, sy + sg.size, cw * 0.26, hair(g), '#7A7A7A', { name: 'Гарын үсгийн мөр' }), T(b, g, { text: '/ ______________ /', x: x0 + cw * 0.7, y: sy, w: cw * 0.3, size: S(9.5), align: 'right', color: dk, name: 'Нэр' }));
    const fy = H - M(16); ls.push(b.rect(x0, fy, cw, hair(g, 0.35), a, { name: 'Хөлийн зураас' }), T(b, g, { text: `РД: ${i.reg}  ·  ${i.bank}: ${i.acct}  ·  ${i.email}  ·  ${i.web}`, x: x0, y: fy + M(1.6), w: cw, size: S(7.5), align: 'center', color: mu, name: 'Хөл' }));
  };
  L.lhTop = { name: 'Дээд толгой', print: true, f(g, b) {
    const { W, P } = g, M = g.mm, S = SZ(g), i = info(g), a = deep(P), x0 = M(30), x1 = W - M(15), cw = x1 - x0, ls = [];
    let y = M(12);
    if (hasLogo(g)) { const lg = b.logo(x0 + cw / 2, y, M(60), false, { align: 'center', maxH: M(14) }); ls.push(...lg.layers); y += lg.h + M(2.5); }
    const nm = T(b, g, { text: i.legal, upper: true, x: x0, y, w: cw, size: S(13), weight: 800, family: g.F.h, ls: 0.04, align: 'center', color: a, name: 'Байгууллагын нэр' }); ls.push(nm); y += nm._h + M(1.5);
    const c1 = T(b, g, { text: i.addr, x: x0, y, w: cw, size: S(8), align: 'center', color: '#555555', name: 'Хаяг' }); ls.push(c1); y += c1._h + M(0.6);
    const c2 = T(b, g, { text: `Утас, факс: ${i.phone}  ·  И-мэйл: ${i.email}  ·  ${i.web}`, x: x0, y, w: cw, size: S(8), align: 'center', color: '#555555', name: 'Холбоо барих' }); ls.push(c2); y += c2._h + M(2.5);
    ls.push(b.rect(x0, y, cw, M(0.7), a, { name: 'Зураас' }), b.rect(x0, y + M(1.3), cw, hair(g), a, { name: 'Зураас' }));
    lhRest(b, g, ls, y + M(8), x0, x1, a);
    return { bg: '#FFFFFF', layers: ls };
  } };
  L.lhSide = { name: 'Хажуу тууз', print: true, f(g, b) {
    const { W, H, P } = g, M = g.mm, S = SZ(g), i = info(g), a = deep(P), bw = M(16), x0 = M(30), x1 = W - M(15), cw = x1 - x0;
    const ls = [b.rect(0, 0, bw, H, a, { name: 'Хажуу тууз' })];
    const vt = T(b, g, { text: i.name, upper: true, x: bw / 2 - H * 0.3, y: 0, w: H * 0.6, size: S(11), weight: 800, ls: 0.3, align: 'center', color: alpha(ink(a), 0.9), name: 'Чимэглэл · нэр' }); vt.y = H * 0.62 - vt._h / 2; vt.rot = -90; ls.push(vt);
    let y = M(12); const lw = cw * 0.52;
    if (hasLogo(g)) { const lg = b.logo(x0, y, lw, false, { maxH: M(13) }); ls.push(...lg.layers); y += lg.h + M(2); }
    const nm = T(b, g, { text: i.legal, upper: true, x: x0, y, w: lw, size: S(12), weight: 800, family: g.F.h, color: '#151515', name: 'Байгууллагын нэр' }); ls.push(nm); y += nm._h;
    let ry = M(12); for (const [t, n] of [[i.addr, 'Хаяг'], [`Утас, факс: ${i.phone}`, 'Утас'], [`И-мэйл: ${i.email}`, 'И-мэйл'], [i.web, 'Вэб']]) { const c = T(b, g, { text: t, x: x0 + cw * 0.56, y: ry, w: cw * 0.44, size: S(8), align: 'right', color: '#555555', name: n }); ls.push(c); ry += c._h + M(0.4); }
    y = Math.max(y, ry) + M(3);
    ls.push(b.rect(x0, y, cw, M(0.6), a, { name: 'Зураас' }));
    lhRest(b, g, ls, y + M(8), x0, x1, a);
    return { bg: '#FFFFFF', layers: ls };
  } };

  // ================= ДУГТУЙ =================
  const stampBox = (b, g, x, y) => { const M = g.mm, S = SZ(g), c = '#A0A0A0', w = M(25), h = M(30); const t = T(b, g, { text: 'МАРК', x, y: 0, w, size: S(8), weight: 700, ls: 0.15, align: 'center', color: c, name: 'Марк' }); t.y = y + (h - t._h) / 2; return [...dashBox(b, x, y, w, h, hair(g), c, M(2), M(1.3), 'Маркийн хүрээ'), t]; };
  const postBoxes = (b, g, x1, y, col = '#1A1A1A') => { // баруун ирмэг x1-д тулсан 5 оронтой шуудангийн индекс
    const M = g.mm, S = SZ(g), bw = M(6), bh = M(8), gp = M(1.2), x0 = x1 - 5 * bw - 4 * gp, ls = [];
    for (let k = 0; k < 5; k++) ls.push(b.rect(x0 + k * (bw + gp), y, bw, bh, 'none', { stroke: alpha(col, 0.55), strokeW: hair(g), name: 'Индексийн нүд' }));
    const t = T(b, g, { text: 'Индекс', x: x0 - M(22), y: 0, w: M(20), size: S(7.5), align: 'right', color: alpha(col, 0.7), name: 'Индекс' }); t.y = y + (bh - t._h) / 2; ls.push(t);
    return { layers: ls, end: y + bh };
  };
  const sender = (b, g, x, y, w, col, mcol, dark) => {
    const M = g.mm, S = SZ(g), i = info(g), out = []; let yy = y;
    const lb = T(b, g, { text: 'Хэнээс:', x, y: yy, w, size: S(7), weight: 700, color: mcol, name: 'Хэнээс' }); out.push(lb); yy += lb._h + M(1);
    if (hasLogo(g)) { const lg = b.logo(x, yy, Math.min(w, M(40)), dark, { maxH: M(8) }); out.push(...lg.layers); yy += lg.h + M(1.5); }
    for (const [t, s, wt, c, n] of [[i.legal, 9, 700, col, 'Илгээгч'], [i.addr, 7.5, 500, mcol, 'Хаяг'], [`Утас: ${i.phone}  ·  ${i.web}`, 7.5, 500, mcol, 'Холбоо барих']]) { const l = T(b, g, { text: t, x, y: yy, w, size: S(s), weight: wt, color: c, name: n }); out.push(l); yy += l._h + M(0.5); }
    return { layers: out, end: yy };
  };
  const recipient = (b, g, ls, x, y, w, label, col) => { // том дугтуйд (C5, C4) бага зэрэг томруулна
    const z = Math.min(1.5, Math.max(1, Math.min(g.mmW / 220, ((g.H / g.W) * g.mmW) / 110))), M = MZ(g, z), S = SZ(g, z), t = T(b, g, { text: label + ':', x, y, w, size: S(10), weight: 700, color: col, name: 'Хүлээн авагч' }); ls.push(t);
    let ly = y + t._h + M(5.5); for (let j = 0; j < 3; j++, ly += M(8.5)) ls.push(b.rect(x, ly, w, hair(g), alpha(col, 0.45), { name: 'Хаягийн мөр' }));
    return ly - M(8.5);
  };
  L.envClassic = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, a = deep(P), mx = M(8), ls = [];
    const sd = sender(b, g, mx, mx, Math.min(W * 0.42, W - M(25) - mx * 3), '#151515', '#555555', false); ls.push(...sd.layers, ...stampBox(b, g, W - mx - M(25), mx));
    const x2 = W * 0.46, w2 = W - x2 - M(10), ly = recipient(b, g, ls, x2, Math.max(sd.end + M(6), H * 0.42), w2, C.k, '#151515');
    ls.push(...postBoxes(b, g, W - M(10), ly + M(4.5)).layers, b.rect(0, H - M(2.5), W, M(2.5), a, { name: 'Зураас' }));
    return { bg: '#FFFFFF', layers: ls };
  } };
  L.envBand = { name: 'Өнгөт хэсэг', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, a = solid(P.a1, '#333333'), pw = Math.max(W * 0.3, M(58)), ia = ink(a), ls = [b.rect(0, 0, pw, H, a, { name: 'Өнгөт хэсэг' })];
    const sd = sender(b, g, M(8), M(8), pw - M(14), ia, alpha(ia, 0.8), lum0(a) < 0.55); ls.push(...sd.layers, ...stampBox(b, g, W - M(8) - M(25), M(8)));
    const x2 = Math.max(W * 0.5, pw + M(14)), ly = recipient(b, g, ls, x2, H * 0.42, W - x2 - M(10), C.k, '#151515');
    ls.push(...postBoxes(b, g, W - M(10), ly + M(4.5)).layers);
    return { bg: '#FFFFFF', layers: ls };
  } };
  L.envWindow = { name: 'Цонхтой', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = deep(P), mx = M(8), i = info(g), ls = [];
    const sd = sender(b, g, mx, mx, Math.min(W * 0.45, W - M(25) - mx * 3), '#151515', '#555555', false); ls.push(...sd.layers, ...stampBox(b, g, W - mx - M(25), mx));
    const wx = M(20), ww = M(90), wh = M(45), wy = H - M(15) - wh; // ISO DL цонх: зүүнээс 20, доороос 15 мм
    ls.push(b.rect(wx, wy, ww, wh, 'none', { stroke: '#B5B5B5', strokeW: hair(g), radius: M(2), name: 'Цонх' }), T(b, g, { text: 'Цонх · хүлээн авагчийн хаяг', x: wx + M(4), y: wy + M(3), w: ww - M(8), size: S(7), color: '#A8A8A8', name: 'Цонхны тайлбар' }));
    recipient(b, g, ls, wx + M(4), wy + M(9.5), ww - M(8), C.k, '#151515');
    const rx = wx + ww + M(8), rw = W - M(8) - rx;
    if (rw > M(30)) { const t = T(b, g, { text: i.web, x: rx, y: 0, w: rw, size: S(9), weight: 700, align: 'right', color: a, name: 'Вэб' }); t.y = H - M(8) - t._h; ls.push(t); }
    ls.push(b.rect(0, H - M(2.5), W, M(2.5), a, { name: 'Зураас' }));
    return { bg: '#FFFFFF', layers: ls };
  } };

  // ================= ХУАНЛИ =================
  // сарын хүснэгт: нимгэн шугам, гарагийн мөр, амралтын өдрийг тодруулна
  const monthGrid = (b, g, x, y, w, h, mo, yr, o = {}) => {
    const { P } = g, S = SZ(g), bgs = [], tx = [], cw = w / 7, first = (new Date(yr, mo, 1).getDay() + 6) % 7, days = new Date(yr, mo + 1, 0).getDate(), R = Math.ceil((first + days) / 7);
    const hh = Math.max(g.pt(7) * 1.7, Math.min(h * 0.09, cw * 0.5)), rh = (h - hh) / R, th = Math.max(1, g.mm(0.2)), lc = alpha(solid(P.ink, '#000000'), 0.18);
    const wk = solid(P.a1, '#C0392B'), hol = P.dark ? '#FF7A7A' : '#D62828', hs = Math.max(S(7), Math.min(hh * 0.5, cw * 0.3)), ds = Math.max(S(o.min || 8), Math.min(rh * 0.5, cw * 0.42, S(40))), H0 = MN_HOLIDAYS[mo] || [];
    bgs.push(b.rect(x, y, w, hh, alpha(solid(P.a1, '#333333'), 0.12), { name: 'Гарагийн мөр' }));
    MN_WD.forEach((d, i) => { const t = T(b, g, { text: d, x: x + i * cw, y: 0, w: cw, size: hs, weight: 700, align: 'center', color: i >= 5 ? wk : P.mute, name: 'Гараг' }); t.y = y + (hh - t._h) / 2; tx.push(t); });
    if (!o.noLines) { for (let r = 0; r <= R; r++) bgs.push(b.rect(x, y + hh + r * rh - th / 2, w, th, lc, { name: 'Шугам' })); for (let c = 0; c <= 7; c++) bgs.push(b.rect(x + c * cw - th / 2, y + hh, th, h - hh, lc, { name: 'Шугам' })); }
    for (let d = 1; d <= days; d++) {
      const p = first + d - 1, c = p % 7, r = Math.floor(p / 7), hd = H0.includes(d), cy = y + hh + r * rh;
      if (hd) bgs.push(b.rect(x + c * cw + th, cy + th, cw - 2 * th, rh - 2 * th, alpha(hol, 0.14), { name: 'Баярын өдөр' }));
      const t = T(b, g, { text: String(d), x: x + c * cw, y: 0, w: cw, size: ds, weight: hd || c >= 5 ? 800 : 600, align: 'center', color: hd ? hol : c >= 5 ? wk : P.ink, name: hd ? 'Баярын өдөр' : 'Өдөр' }); t.y = cy + (rh - t._h) / 2; tx.push(t);
    }
    return [...bgs, ...tx];
  };
  // хуанлийн доод мөр: баярын тайлбар (зүүн) + лого (баруун)
  const calFoot = (b, g, x, w, bot, mo, note = HOL_NOTE[mo]) => {
    const { P } = g, M = g.mm, S = SZ(g), out = [];
    const lg = b.logo(x + w, 0, Math.min(w * 0.3, M(45)), P.dark, { align: 'right', maxH: Math.max(M(7), g.W * 0.03) }); b.shift(lg.layers, 0, bot - lg.h); out.push(...lg.layers);
    let top = bot - lg.h;
    if (note) { const t = T(b, g, { text: note, x, y: 0, w: w * 0.64, size: Math.max(S(7.5), g.W * 0.013), weight: 600, color: P.dark ? '#FF9A9A' : '#C62828', name: 'Баярын тайлбар' }); t.y = bot - t._h; out.push(t); top = Math.min(top, t.y); }
    return { layers: out, top };
  };
  L.calPhoto = { name: 'Зурагтай', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), mo = C.mo ?? 0, yr = C.y ?? Y;
    if (g.wide) { // ширээний: дээд 12 мм-ийг спираль (wire-o) нүхэнд чөлөөлнө
      const top = M(12), pw = W * 0.44, x = pw + M(7), w = W - x - M(7);
      const ls = [b.photo(0, 0, top, pw, H - top, { name: 'Зураг' })];
      const ns = Math.min(S(34), (H - top) * 0.16), num = T(b, g, { text: String(mo + 1), x, y: top + M(1), w: ns * 1.4, size: ns, lh: 1, weight: 900, family: g.F.h, color: a, name: 'Сар' });
      const nx = x + ns * 1.4, nw = w - ns * 1.4, nm = T(b, g, { text: C.h, x: nx, y: top + M(1.5), w: nw, size: Math.max(S(9), ns * 0.32), weight: 800, family: g.F.h, ls: 0.04, name: 'Сарын нэр' });
      const yt = T(b, g, { text: `${yr} · ${C.s}`, x: nx, y: nm.y + nm._h + M(0.6), w: nw, size: Math.max(S(7.5), ns * 0.2), color: P.mute, name: 'Он' });
      const gy = Math.max(num.y + num._h, yt.y + yt._h) + M(3), ft = calFoot(b, g, x, w, H - M(5.5), mo);
      ls.push(num, nm, yt, ...monthGrid(b, g, x, gy, w, ft.top - M(2.5) - gy, mo, yr), ...ft.layers);
      return { bg: P.bg, layers: ls };
    }
    const m = Math.max(M(10), W * 0.06), ph = H * 0.46, ls = [b.photo(0, 0, 0, W, ph, { name: 'Зураг' })];
    const ns = W * 0.11, ty = ph + H * 0.02, num = T(b, g, { text: String(mo + 1), x: m, y: ty, w: ns * 1.4, size: ns, lh: 1, weight: 900, family: g.F.h, color: a, name: 'Сар' });
    const nx = m + ns * 1.4, nw = W - m - nx, nm = T(b, g, { text: C.h, x: nx, y: ty + ns * 0.08, w: nw, size: Math.max(S(10), W * 0.036), weight: 800, family: g.F.h, ls: 0.05, name: 'Сарын нэр' });
    const yt = T(b, g, { text: `${yr} · ${C.s}`, x: nx, y: nm.y + nm._h + W * 0.006, w: nw, size: Math.max(S(8), W * 0.022), color: P.mute, name: 'Он' });
    const gy = Math.max(num.y + num._h, yt.y + yt._h) + H * 0.02, ft = calFoot(b, g, m, W - 2 * m, H - Math.max(M(7), m * 0.7), mo);
    ls.push(num, nm, yt, ...monthGrid(b, g, m, gy, W - 2 * m, ft.top - H * 0.018 - gy, mo, yr), ...ft.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.calGrid = { name: 'Цэвэр', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ic = ink(a), mo = C.mo ?? 0, yr = C.y ?? Y, top = g.wide ? M(12) : 0, m = Math.max(M(10), W * 0.06);
    const ts = g.wide ? Math.max(S(12), Math.min(W * 0.045, (H - top) * 0.09)) : W * 0.06, pad = Math.max(M(4), ts * 0.4);
    const nm = T(b, g, { text: C.h, x: m, y: top + pad, w: W - 2 * m, size: ts, weight: 900, family: g.F.h, color: ic, name: 'Сарын нэр' });
    const yt = T(b, g, { text: `${yr} · ${C.s}`, x: m, y: nm.y + nm._h + ts * 0.1, w: W - 2 * m, size: Math.max(S(8), ts * 0.4), color: alpha(ic, 0.85), name: 'Он' });
    const hb = yt.y + yt._h + pad, ft = calFoot(b, g, m, W - 2 * m, H - Math.max(M(7), m * 0.7), mo), gy = hb + Math.max(M(5), H * 0.025);
    return { bg: P.bg, layers: [b.rect(0, 0, W, hb, a, { name: 'Толгой' }), nm, yt, ...monthGrid(b, g, m, gy, W - 2 * m, ft.top - Math.max(M(3), H * 0.018) - gy, mo, yr, { k: 1.2 }), ...ft.layers] };
  } };
  // нэг хуудсанд 12 сар (жилийн хуанли)
  L.calYear = { name: 'Жилийн хуанли', need: ['yr'], print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), yr = C.y ?? Y, top = g.wide ? M(12) : 0, m = Math.max(M(8), W * 0.045);
    const ts = g.wide ? Math.max(S(14), Math.min(S(40), (H - top) * 0.08)) : W * 0.07;
    const tt = T(b, g, { text: String(yr), x: m, y: top + M(3), w: W * 0.5, size: ts, lh: 1, weight: 900, family: g.F.h, color: a, name: 'Он' });
    const lg = b.logo(W - m, 0, W * 0.3, P.dark, { align: 'right', maxH: Math.max(M(6), ts * 0.7) }); b.shift(lg.layers, 0, tt.y + (tt._h - lg.h) / 2);
    const ls = [tt, ...lg.layers], hol = P.dark ? '#FF7A7A' : '#D62828';
    const lgd = T(b, g, { text: 'Нийтийн амралтын өдөр  ·  Цагаан сар, Чингис хааны өдөр — билгийн тооллоор (жил бүр өөр)', x: m + Math.max(M(5), W * 0.022), y: 0, w: W - 2 * m - M(5), size: Math.max(S(7.5), W * 0.013), color: P.mute, name: 'Тайлбар' }); lgd.y = H - Math.max(M(6), m * 0.6) - lgd._h; const sq = lgd.size * 0.8;
    ls.push(b.rect(m, lgd.y + (lgd._h - sq) / 2, sq, sq, alpha(hol, 0.6), { name: 'Тэмдэглэгээ' }), lgd);
    const cols = g.wide ? (W / H > 1.8 ? 6 : 4) : 3, rows = 12 / cols, gx = Math.max(M(4), W * 0.025), gy = Math.max(M(3), H * 0.015), y0 = tt.y + tt._h + Math.max(M(4), H * 0.02), y1 = lgd.y - Math.max(M(3), H * 0.012);
    const mw = (W - 2 * m - (cols - 1) * gx) / cols, mh = (y1 - y0 - (rows - 1) * gy) / rows;
    for (let k = 0; k < 12; k++) {
      const x = m + (k % cols) * (mw + gx), y = y0 + Math.floor(k / cols) * (mh + gy);
      const t = b.fit({ text: MN_MONTHS[k], x, y, w: mw, family: g.F.b, weight: 800, color: a, name: 'Сарын нэр' }, Math.max(S(7.5), Math.min(mw * 0.075, mh * 0.08)), S(7), 1); ls.push(t);
      ls.push(...monthGrid(b, g, x, y + t._h + M(1), mw, mh - t._h - M(1), k, yr, { min: 7 }));
    }
    return { bg: P.bg, layers: ls };
  } };

  // ================= ID КАРТ · БЭЙЖ =================
  L.idCard = { name: 'ID карт', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, a = solid(P.a1, '#1F3A5F'), ia = ink(a), v = H > W, mmH = (H / W) * g.mmW, dk = P.dark ? P.ink : '#151515', mu = P.mute;
    const iss = `Олгосон: ${Y - 1}.01.05`, exp = `Хүчинтэй: ${Y + 1}.01.05`;
    if (v) { // босоо: дээд 10 мм оосрын нүхэнд чөлөөтэй
      const z = Math.min(g.mmW / 54, mmH / 85.6), Mz = MZ(g, z), S = SZ(g, z), mx = Mz(4.5), cw = W - 2 * mx;
      const ls = [b.rect(0, 0, W, Mz(23), a, { name: 'Толгой' }), ...b.logo(W / 2, Mz(11), cw * 0.8, lum0(a) < 0.55, { align: 'center', maxH: Mz(7) }).layers];
      const pw = Mz(21), ph = Mz(26), py = Mz(20); ls.push(b.photo(0, (W - pw) / 2, py, pw, ph, { radius: Mz(1.5), stroke: '#FFFFFF', strokeW: Mz(0.8), name: 'Зураг' }));
      let y = py + ph + Mz(1.6);
      if (C.k) { const kt = T(b, g, { text: C.k, x: mx, y, w: cw, size: S(7), weight: 800, ls: 0.12, align: 'center', color: mu, name: 'Картын төрөл' }); ls.push(kt); y += kt._h + Mz(0.4); }
      const nm = head(b, g, C.nm, mx, y, cw, S(12), S(9), 1, { align: 'center', upper: false, color: dk, name: 'Нэр' }); ls.push(nm); y += nm._h + Mz(0.6);
      for (const [t, s, wt, c, n] of [[C.ti, 8, 700, solid(P.a1, '#1F3A5F'), 'Албан тушаал'], [C.dep || '', 7.5, 500, mu, 'Хэлтэс'], [C.n, 9, 800, dk, 'Дугаар'], [iss, 7, 500, mu, 'Олгосон'], [exp, 7, 500, mu, 'Дуусах']]) { if (!t) continue; const l = T(b, g, { text: t, x: mx, y, w: cw, size: S(s), weight: wt, align: 'center', color: c, ls: n === 'Дугаар' ? 0.08 : 0, name: n }); ls.push(l); y += l._h + Mz(n === 'Хэлтэс' ? 1.2 : 0.4); }
      const sy = Math.max(y + Mz(3.5), Mz(75)); ls.push(b.rect(W / 2 - cw * 0.3, sy, cw * 0.6, hair(g), alpha(solid(dk, '#151515'), 0.6), { name: 'Гарын үсгийн мөр' }), T(b, g, { text: 'Гарын үсэг', x: mx, y: sy + Mz(0.6), w: cw, size: S(7), align: 'center', color: mu, name: 'Гарын үсэг' }));
      ls.push(b.rect(0, H - Mz(3), W, Mz(3), a, { name: 'Доод зурвас' }));
      return { bg: P.bg, layers: ls };
    }
    const z = Math.min(g.mmW / 85.6, mmH / 54), Mz = MZ(g, z), S = SZ(g, z), mx = Mz(5);
    const ls = [b.rect(0, 0, W, Mz(12.5), a, { name: 'Толгой' }), ...b.logo(mx, Mz(3.6), W * 0.45, lum0(a) < 0.55, { maxH: Mz(6) }).layers];
    const kt = T(b, g, { text: C.k || 'АЖИЛТНЫ ҮНЭМЛЭХ', x: W * 0.5, y: 0, w: W * 0.5 - mx, size: S(7), weight: 800, ls: 0.08, align: 'right', color: ia, name: 'Картын төрөл' }); kt.y = (Mz(12.5) - kt._h) / 2 + Mz(0.6); ls.push(kt);
    const pw = Mz(20), ph = Mz(25), py = Mz(15.5); ls.push(b.photo(0, mx, py, pw, ph, { radius: Mz(1.2), name: 'Зураг' }));
    const x = mx + pw + Mz(4), w = W - x - mx; let y = py;
    const nm = head(b, g, C.nm, x, y, w, S(11), S(8.5), 2, { upper: false, color: dk, name: 'Нэр' }); ls.push(nm); y += nm._h + Mz(0.6);
    for (const [t, s, wt, c, n] of [[C.ti, 8, 700, solid(P.a1, '#1F3A5F'), 'Албан тушаал'], [C.dep || '', 7.5, 500, mu, 'Хэлтэс'], [C.n, 8.5, 800, dk, 'Дугаар'], [iss, 7, 500, mu, 'Олгосон'], [exp, 7, 500, mu, 'Дуусах']]) { if (!t) continue; const l = T(b, g, { text: t, x, y, w, size: S(s), weight: wt, color: c, ls: n === 'Дугаар' ? 0.08 : 0, name: n }); ls.push(l); y += l._h + Mz(n === 'Хэлтэс' ? 1 : 0.3); }
    const sy = Math.max(y + Mz(3.5), py + ph + Mz(2)), sl = T(b, g, { text: 'Гарын үсэг', x: mx, y: sy + Mz(0.6), w: pw, size: S(7), align: 'center', color: mu, name: 'Гарын үсэг' });
    ls.push(b.rect(mx, sy, pw, hair(g), alpha(solid(dk, '#151515'), 0.6), { name: 'Гарын үсгийн мөр' }), sl, b.rect(0, H - Mz(2.5), W, Mz(2.5), a, { name: 'Доод зурвас' }));
    return { bg: P.bg, layers: ls };
  } };
  L.idBack = { name: 'Ар тал', print: true, f(g, b) {
    const { W, H, P } = g, M = g.mm, i = info(g), a = solid(P.a1, '#1F3A5F'), v = H > W, mmH = (H / W) * g.mmW, dk = P.dark ? P.ink : '#151515', mu = P.mute;
    const qv = g.ctx.web ? `https://${String(g.ctx.web).replace(/^https?:\/\//, '')}` : `tel:${i.phone.replace(/\s/g, '')}`;
    const rows = [['Энэхүү үнэмлэхийг бусдад шилжүүлэхийг хориглоно.', 7, 500, mu, 'Анхааруулга'], [`Олдвол: ${i.phone}`, 8, 800, dk, 'Олдвол'], [i.addr, 7, 500, mu, 'Хаяг'], [i.web, 7.5, 700, solid(P.a1, '#1F3A5F'), 'Вэб']];
    if (v) {
      const z = Math.min(g.mmW / 54, mmH / 85.6), Mz = MZ(g, z), S = SZ(g, z), mx = Mz(4.5), cw = W - 2 * mx, ls = [];
      let y = Mz(11); const lg = b.logo(W / 2, y, cw * 0.8, P.dark, { align: 'center', maxH: Mz(7) }); ls.push(...lg.layers); y += lg.h + Mz(1.2);
      if (hasLogo(g)) { const t = T(b, g, { text: i.legal, x: mx, y, w: cw, size: S(8), weight: 700, align: 'center', color: dk, name: 'Байгууллага' }); ls.push(t); y += t._h; }
      const q = Math.max(M(16), Mz(22)); y += Mz(2); ls.push(codeLayer('qr', qv, (W - q) / 2, y, q, q, { fill: '#000000', bg: '#FFFFFF', name: 'QR код' })); y += q + Mz(2.5);
      for (const [t, s, wt, c, n] of rows) { const l = T(b, g, { text: t, x: mx, y, w: cw, size: S(s), weight: wt, align: 'center', color: c, name: n }); ls.push(l); y += l._h + Mz(0.8); }
      ls.push(b.rect(0, H - Mz(3), W, Mz(3), a, { name: 'Доод зурвас' }));
      return { bg: P.bg, layers: ls };
    }
    const z = Math.min(g.mmW / 85.6, mmH / 54), Mz = MZ(g, z), S = SZ(g, z), mx = Mz(5), q = Math.max(M(16), Mz(22)), qx = W - mx - q, w = qx - mx - Mz(4), ls = [];
    let y = Mz(5); const lg = b.logo(mx, y, w * 0.8, P.dark, { maxH: Mz(6) }); ls.push(...lg.layers); y += lg.h + Mz(1);
    if (hasLogo(g)) { const t = T(b, g, { text: i.legal, x: mx, y, w, size: S(8), weight: 700, color: dk, name: 'Байгууллага' }); ls.push(t); y += t._h + Mz(0.8); }
    y += Mz(1); for (const [t, s, wt, c, n] of rows) { const l = T(b, g, { text: t, x: mx, y, w, size: S(s), weight: wt, color: c, name: n }); ls.push(l); y += l._h + Mz(0.8); }
    const qy = Math.max(Mz(5), (H - q) / 2 - Mz(2)); ls.push(codeLayer('qr', qv, qx, qy, q, q, { fill: '#000000', bg: '#FFFFFF', name: 'QR код' }), T(b, g, { text: 'Скан хийх', x: qx, y: qy + q + Mz(0.6), w: q, size: S(7), align: 'center', color: mu, name: 'QR тайлбар' }));
    ls.push(b.rect(0, H - Mz(2.5), W, Mz(2.5), a, { name: 'Доод зурвас' }));
    return { bg: P.bg, layers: ls };
  } };

  // ================= ТАМГАНЫ КАРТ (урамшуулал) =================
  L.lyFront = { name: 'Нүүр тал', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ic = ink(a), mx = M(5), i = info(g), a2 = solid(P.a2, '#888888');
    const ls = [b.ell(W - M(36), -M(12), M(48), M(48), alpha(a2, 0.35), { name: 'Чимэглэл' }), b.ell(W - M(22), H - M(16), M(30), M(30), alpha(ic, 0.1), { name: 'Чимэглэл' })];
    ls.push(...b.logo(mx, mx, W * 0.45, lum0(a) < 0.55, { maxH: M(8) }).layers);
    const gs = M(15); ls.push(...gift(b, W - mx - gs, (H - gs) / 2 - M(1), gs, ic, lum0(a2) > 0.4 && Math.abs(lum0(a2) - lum0(ic)) > 0.25 ? a2 : alpha(ic, 0.5)));
    const hd = head(b, g, C.h, mx, M(16), W - 2 * mx - gs - M(4), S(16), S(10), 2, { color: ic }); ls.push(hd);
    ls.push(T(b, g, { text: C.s, x: mx, y: hd.y + hd._h + M(1.5), w: W - 2 * mx - gs - M(4), size: S(8), color: alpha(ic, 0.85), name: 'Тайлбар' }));
    const ct = T(b, g, { text: `${i.phone}  ·  ${i.web}`, x: mx, y: 0, w: W - 2 * mx, size: S(7), weight: 600, color: alpha(ic, 0.9), name: 'Холбоо барих' }); ct.y = H - M(4.5) - ct._h; ls.push(ct);
    return { bg: a, layers: ls };
  } };
  L.lyStamp = { name: 'Тамганы тал', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), n = C.n || 10, cols = n <= 6 ? n : Math.ceil(n / 2), rows = Math.ceil(n / cols), a = solid(P.a1, '#333333'), mx = M(5), i = info(g), dk = P.dark ? P.ink : '#151515';
    const tt = T(b, g, { text: C.s, x: mx, y: M(4.2), w: W - 2 * mx, size: S(8.5), weight: 700, align: 'center', color: dk, name: 'Заавар' }), ls = [tt];
    const fy = tt.y + tt._h + M(1.2), hw = (W - 2 * mx - M(4)) / 2;
    field(b, g, ls, 'Нэр:', mx, fy, hw, S(7.5), { color: P.mute, line: alpha(solid(dk, '#151515'), 0.45), name: 'Үйлчлүүлэгч' });
    field(b, g, ls, 'Хүчинтэй:', mx + hw + M(4), fy, hw, S(7.5), { color: P.mute, line: alpha(solid(dk, '#151515'), 0.45), name: 'Хугацаа' });
    const ct = T(b, g, { text: `${i.phone}  ·  ${i.web}`, x: mx, y: 0, w: W - 2 * mx, size: S(7), color: P.mute, align: 'center', name: 'Утас' }); ct.y = H - M(4) - ct._h; ls.push(ct);
    const g0 = fy + S(7.5) * 1.15 + M(3), g1 = ct.y - M(2.2), gw = W - 2 * mx, gp = M(2.2), cs = Math.min(gw / cols - gp, (g1 - g0) / rows - gp), oy = g0 + (g1 - g0 - rows * (cs + gp) + gp) / 2;
    for (let j = 0; j < n; j++) {
      const r = Math.floor(j / cols), inRow = Math.min(cols, n - r * cols), c = j % cols, ox = mx + (gw - inRow * (cs + gp) + gp) / 2, x = ox + c * (cs + gp), y = oy + r * (cs + gp), last = j === n - 1;
      ls.push(b.ell(x, y, cs, cs, last ? a : 'none', { stroke: a, strokeW: Math.max(2, M(0.4)), name: 'Тамга' }));
      if (last) ls.push(...gift(b, x + cs * 0.22, y + cs * 0.2, cs * 0.56, ink(a), alpha(ink(a), 0.55)));
      else { const t = T(b, g, { text: String(j + 1), x, y: 0, w: cs, size: Math.max(S(7), cs * 0.32), weight: 700, align: 'center', color: a, opacity: 0.35, name: 'Чимэглэл · тоо' }); t.y = y + (cs - t._h) / 2; ls.push(t); }
    }
    return { bg: P.bg, layers: ls };
  } };

  // ================= БҮТЭЭГДЭХҮҮНИЙ ШОШГО =================
  L.lbProduct = { name: 'Шошго', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ia = ink(a), i = info(g), mx = M(4.5), cw = W - 2 * mx, wide = W / H > 1.25, dk = P.dark ? P.ink : '#151515';
    const hb = M(9.5), ls = [b.rect(0, 0, W, hb, a, { name: 'Тууз' })], lg = b.logo(mx, 0, cw * 0.5, lum0(a) < 0.55, { maxH: M(5) }); b.shift(lg.layers, 0, M(3.6) + (hb - M(3.6) - lg.h) / 2 - M(0.3)); ls.push(...lg.layers);
    const kt = T(b, g, { text: (C.k || '').toUpperCase(), x: W / 2, y: 0, w: W / 2 - mx, size: S(7), weight: 800, ls: 0.12, align: 'right', color: ia, name: 'Шошго' }); kt.y = M(3.6) + (hb - M(3.6) - kt._h) / 2 - M(0.3); ls.push(kt);
    const code = ean13('865000000001'), bw = M(wide ? 26 : 24), bh = M(wide ? 14 : 12), y0 = hb + M(2.2), yb = H - M(4.2);
    const lw = wide ? cw * 0.47 : cw, rx = wide ? mx + lw + M(4) : mx, rw = wide ? W - mx - rx : cw;
    // зүүн: нэр, дэд нэр, цэвэр жин
    let y = y0; const nm = head(b, g, C.h, mx, y, lw, S(wide ? ((H / W) * g.mmW < 60 ? 13 : 17) : 14), S(9), 2, { color: dk }); ls.push(nm); y += nm._h + M(0.8);
    const sb = T(b, g, { text: C.s, x: mx, y, w: wide ? lw : lw * 0.62, size: S(8), color: P.mute, name: 'Дэд' }); ls.push(sb);
    const wt = T(b, g, { text: `Цэвэр жин: ${C.w}`, x: wide ? mx : mx + lw * 0.62, y: wide ? y + sb._h + M(1) : y, w: wide ? lw : lw * 0.38, size: S(wide ? 10 : 8.5), weight: 800, align: wide ? 'left' : 'right', color: dk, name: 'Жин' }); ls.push(wt);
    y = Math.max(y + sb._h, wt.y + wt._h) + M(1.6);
    // мэдээллийн мөрүүд: багтахгүй бол товчилсон хувилбар
    const sets = [
      [[`Найрлага: ${C.i}`, 'Найрлага'], [`Хадгалах нөхцөл: ${C.st}`, 'Хадгалах'], ['Үйлдвэрлэсэн: ____.__.__', 'Огноо'], ['Хүчинтэй хугацаа: ____.__.__', 'Дуусах'], ['Багц: ______  ·  MNS ______', 'Багц'], [`Үйлдвэрлэгч: ${i.legal}, ${i.addr}`, 'Үйлдвэрлэгч']],
      [[`Найрлага: ${C.i}`, 'Найрлага'], [`Хадгалах: ${C.st}`, 'Хадгалах'], ['Үйлд: ____.__.__  Дуусах: ____.__.__', 'Огноо'], ['Багц: ____  ·  MNS ______', 'Багц'], [`Үйлдвэрлэгч: ${i.legal}`, 'Үйлдвэрлэгч']],
    ];
    const iy = wide ? y0 + M(0.6) : y, lim = wide ? yb : yb - bh - M(1.5);
    let info0 = [];
    // дөрвөлжин шошгонд: зураасан кодын түвшинд хүрсэн мөрүүдийг нарийсгана
    for (const set of sets) { info0 = []; let yy = iy; for (const [t, n] of set) { let l = T(b, g, { text: t, x: rx, y: yy, w: rw, size: S(7), lh: 1.18, color: dk, name: n }); if (!wide && yy + l._h > lim) l = T(b, g, { text: t, x: rx, y: yy, w: rw - bw - M(2), size: S(7), lh: 1.18, color: dk, name: n }); info0.push(l); yy += l._h + M(0.5); } if (yy - M(0.5) <= (wide ? lim : yb)) break; }
    ls.push(...info0);
    if (wide) { const bh2 = Math.max(M(9), Math.min(bh, yb - y)); ls.push(codeLayer('ean13', code, mx, yb - bh2, Math.min(bw, lw), bh2, { fill: '#000000', bg: '#FFFFFF', name: 'Зураасан код' })); }
    else ls.push(codeLayer('ean13', code, W - mx - bw, yb - bh, bw, bh, { fill: '#000000', bg: '#FFFFFF', name: 'Зураасан код' }));
    ls.push(b.rect(0, H - M(1.6), W, M(1.6), a, { name: 'Тууз' }));
    return { bg: P.bg, layers: ls };
  } };

  // ================= ТАСАЛБАР =================
  L.tkEvent = { name: 'Тасалбар', print: true, f(g, b) {
    const { W, H, P, C } = g, mmH = (H / W) * g.mmW, z = Math.min(g.mmW / 140, mmH / 50), M = g.mm, Mz = MZ(g, z), S = SZ(g, z), a = solid(P.a1, '#333333'), ia = ink(a);
    const sw = Math.max(W * 0.27, Mz(40)), x2 = W - sw, mx = Math.max(M(5.5), Mz(5.5)), wm = x2 - mx - Mz(5), serial = String(C.n || '0001').replace(/\D/g, '') || '0001';
    const ls = [b.photo(0, 0, 0, x2, H, { name: 'Зураг' }), b.rect(0, 0, x2, H, alpha('#000000', 0.55), { name: 'Бүдэг' }), b.rect(x2, 0, sw, H, a, { name: 'Хадгалах хэсэг' })];
    ls.push(...dashV(b, x2 - Math.max(2, M(0.35)) / 2, M(1), H - M(2), Math.max(2, M(0.35)), '#FFFFFF', M(2), M(1.4), 'Цоолтуур'));
    // үндсэн хэсэг
    const nt = T(b, g, { text: C.n, x: x2 - Mz(5) - wm * 0.4, y: mx, w: wm * 0.4, size: S(8.5), weight: 800, ls: 0.06, align: 'right', color: '#FFFFFF', name: 'Дугаар' });
    const kt = T(b, g, { text: C.k.toUpperCase(), x: mx, y: mx, w: wm * 0.58, size: S(7.5), weight: 700, ls: 0.2, color: '#FFFFFF', name: 'Шошго' });
    const hd = head(b, g, C.h, mx, kt.y + kt._h + Mz(1.5), wm, S(22), S(11), 2, { color: '#FFFFFF' });
    const sb = T(b, g, { text: C.s, x: mx, y: hd.y + hd._h + Mz(1.2), w: wm, size: S(8.5), color: 'rgba(255,255,255,.88)', name: 'Цаг, байршил' });
    const rs = T(b, g, { text: `ЭГНЭЭ ${C.r || '___'}   ·   СУУДАЛ ${C.st || '___'}`, x: mx, y: 0, w: wm * 0.55, size: S(8.5), weight: 800, ls: 0.05, color: '#FFFFFF', name: 'Суудал' });
    const pr = b.fit({ text: C.p, x: mx + wm * 0.55, y: 0, w: wm * 0.45, family: g.F.h, weight: 900, align: 'right', color: '#FFFFFF', lh: 1, name: 'Үнэ' }, S(20), S(10), 1);
    pr.y = H - mx - pr._h; rs.y = pr.y + pr._h - rs._h;
    ls.push(nt, kt, hd, sb, rs, pr);
    // хадгалах хэсэг (тасархай)
    const sx = x2 + Mz(4.5), sw2 = W - sx - Math.max(M(4.5), Mz(4.5)); let y = mx;
    for (const [t, s, wt, n, o] of [[C.h, 8, 800, 'Тасалбар · нэр', { lh: 1.1 }], [C.d || C.s, 7, 500, 'Тасалбар · огноо', { color: alpha(ia, 0.85) }], [`Эгнээ ${C.r || '__'} · Суудал ${C.st || '__'}`, 7.5, 700, 'Тасалбар · суудал', {}], [C.n, 8.5, 800, 'Дугаар', { ls: 0.06 }]]) { const l = T(b, g, { text: t, x: sx, y, w: sw2, size: S(s), weight: wt, color: ia, name: n, ...o }); ls.push(l); y += l._h + Mz(1); }
    const bh = Math.min(Mz(10), H - y - mx - Mz(1)); if (bh > M(5)) ls.push(codeLayer('code128', serial, sx, H - mx - bh, sw2, bh, { fill: '#000000', bg: '#FFFFFF', name: 'Зураасан код' }));
    return { bg: '#111111', layers: ls };
  } };

  // ================= СУГАЛАА =================
  const raffle = (g, b, style) => {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), i = info(g), a = solid(P.a1, '#C0392B'), ia = ink(a), sw = Math.max(W * 0.3, M(34)), mx = M(4.6), dk = '#151515', mu = '#5A5A5A';
    const color = style === 'color', ls = [];
    if (color) ls.push(b.rect(sw, 0, W - sw, H, a, { name: 'Үндсэн хэсэг' }), b.ell(W - M(28), -M(14), M(42), M(42), alpha(ia, 0.1), { name: 'Чимэглэл' }));
    else ls.push(b.rect(sw + M(2.5), M(2.5), W - sw - M(5), H - M(5), 'none', { stroke: a, strokeW: M(0.6), radius: M(1.5), name: 'Хүрээ' }), b.rect(0, 0, sw, H, alpha(a, 0.1), { name: 'Хадгалах хэсэг' }));
    ls.push(...dashV(b, sw - Math.max(2, M(0.3)) / 2, M(1), H - M(2), Math.max(2, M(0.3)), color ? '#7A7A7A' : a, M(2), M(1.4), 'Цоолтуур'));
    // хадгалах хэсэг: дугаар, нэр, утас
    const sx = mx, sw2 = sw - mx - M(3.5); let y = mx;
    const sn = T(b, g, { text: C.n, x: sx, y, w: sw2, size: S(10), weight: 800, ls: 0.06, color: dk, name: 'Дугаар' }); ls.push(sn); y += sn._h + M(1.2);
    const sk = T(b, g, { text: C.k, x: sx, y, w: sw2, size: S(7), weight: 700, ls: 0.1, color: mu, name: 'Тасалбар · төрөл' }); ls.push(sk); y += sk._h + M(2.5);
    y = field(b, g, ls, 'Нэр:', sx, y, sw2, S(7.5), { name: 'Нэр' }) + M(2.8);
    y = field(b, g, ls, 'Утас:', sx, y, sw2, S(7.5), { name: 'Утас' }) + M(2.2);
    const sd = T(b, g, { text: C.d, x: sx, y: 0, w: sw2, size: S(7), color: mu, name: 'Тасалбар · огноо' }); sd.y = Math.max(y, H - mx - sd._h); ls.push(sd);
    // үндсэн хэсэг
    const x = sw + M(6), w = W - x - M(6), ic = color ? ia : dk, ac = color ? ia : a;
    const lg = b.logo(x, M(5), w * 0.45, color && lum0(a) < 0.55, { maxH: M(6) }); ls.push(...lg.layers);
    const nt = T(b, g, { text: C.n, x: x + w * 0.5, y: M(5), w: w * 0.5, size: S(10), weight: 800, ls: 0.06, align: 'right', color: ic, name: 'Дугаар' }); ls.push(nt);
    let yy = Math.max(M(5) + lg.h, nt.y + nt._h) + M(1.5);
    const kt = T(b, g, { text: C.k, x, y: yy, w, size: S(7.5), weight: 800, ls: 0.2, color: alpha(ac, 0.85), name: 'Шошго' }); ls.push(kt); yy += kt._h + M(0.6);
    const hd = head(b, g, C.h, x, yy, w, S(17), S(10), 2, { color: ic }); ls.push(hd); yy += hd._h + M(1);
    const pz = T(b, g, { text: C.s, x, y: yy, w, size: S(8.5), weight: 600, color: alpha(ic, 0.9), name: 'Шагнал' }); ls.push(pz);
    const pr = b.fit({ text: C.p, x: x + w * 0.55, y: 0, w: w * 0.45, family: g.F.h, weight: 900, align: 'right', color: ac, lh: 1, name: 'Үнэ' }, S(16), S(9), 1); pr.y = H - M(5.5) - pr._h;
    const dd = T(b, g, { text: C.d, x, y: 0, w: w * 0.55, size: S(7.5), weight: 600, color: alpha(ic, 0.85), name: 'Тохирол' }); dd.y = pr.y + pr._h - dd._h; ls.push(pr, dd);
    return { bg: color ? '#FFFFFF' : '#FFFFFF', layers: ls };
  };
  L.rfColor = { name: 'Өнгөт сугалаа', print: true, f: (g, b) => raffle(g, b, 'color') };
  L.rfFrame = { name: 'Хүрээтэй сугалаа', print: true, f: (g, b) => raffle(g, b, 'frame') };

  // ================= ТАМГА · ТЭМДЭГ (нэг өнгө) =================
  const stampRect = (g, b, kind) => { // тэгш өнцөгт тэмдэг 60×20
    const { W, H } = g, M = g.mm, S = SZ(g), i = info(g), c = kind === 'seal' ? '#3B2A8C' : '#1B3FA0', ls = [];
    ls.push(b.rect(M(0.9), M(0.9), W - M(1.8), H - M(1.8), 'none', { stroke: c, strokeW: M(0.7), radius: M(1), name: 'Хүрээ' }), b.rect(M(2.1), M(2.1), W - M(4.2), H - M(4.2), 'none', { stroke: c, strokeW: M(0.3), radius: M(0.6), name: 'Хүрээ' }));
    const rows = kind === 'seal' ? [[i.legal.toUpperCase(), 8, 800, 'Байгууллага'], ['ИРСЭН Дугаар: ________', 8, 700, 'Ирсэн'], ['20___ оны ___ сарын ___', 8, 600, 'Огноо']] : [[i.legal.toUpperCase(), 9, 800, 'Байгууллага'], [`РД ${i.reg}  ·  Утас ${i.phone}`, 7, 600, 'РД'], [i.addr, 7, 500, 'Хаяг']];
    const ts = rows.map(([t, s, wt, n]) => T(b, g, { text: t, x: M(4), y: 0, w: W - M(8), size: S(s), weight: wt, align: 'center', color: c, name: n }));
    const th = ts.reduce((s, t) => s + t._h, 0) + M(0.6) * (ts.length - 1); let y = (H - th) / 2; for (const t of ts) { t.y = y; y += t._h + M(0.6); ls.push(t); }
    return { bg: '#FFFFFF', layers: ls };
  };
  const stampRound = (g, b, kind) => {
    const { W, H } = g, M = g.mm, S = SZ(g), i = info(g), c = kind === 'seal' ? '#3B2A8C' : '#1B3FA0', R = Math.min(W, H) / 2, cx = W / 2, cy = H / 2, ls = [];
    const ow = M(kind === 'seal' ? 1.1 : 0.8); ls.push(b.ell(cx - R + M(0.9), cy - R + M(0.9), 2 * R - M(1.8), 2 * R - M(1.8), 'none', { stroke: c, strokeW: ow, name: 'Гадна хүрээ' }));
    if (kind !== 'seal') ls.push(b.ell(cx - R + M(2), cy - R + M(2), 2 * R - M(4), 2 * R - M(4), 'none', { stroke: c, strokeW: M(0.3), name: 'Гадна хүрээ' }));
    // тойрог бичвэр: багтахгүй бол богиносгоно (≥7pt)
    const edge = M(kind === 'seal' ? 3.6 : 3.7), opts = [`${i.legal} • УЛААНБААТАР ХОТ • МОНГОЛ УЛС • `, `${i.legal} • УЛААНБААТАР ХОТ • `, `${i.legal} • `].map((t) => t.toUpperCase());
    let txt = opts[opts.length - 1], sz = S(7);
    for (const t of opts) { const s = Math.min(S(9), (2 * Math.PI * (R - edge - S(7) / 2)) / ([...t].length * 0.78)); if (s >= S(7)) { txt = t; sz = s; break; } }
    const rr = R - edge - sz / 2; ls.push(...ring(b, g, txt, cx, cy, rr, sz, c));
    const ri = rr - sz / 2 - M(1.2); ls.push(b.ell(cx - ri, cy - ri, 2 * ri, 2 * ri, 'none', { stroke: c, strokeW: M(0.4), name: 'Дотор хүрээ' }));
    if (kind === 'seal') for (let k = 0; k < 24; k++) { const an = (k / 24) * Math.PI * 2, d = M(0.7), r2 = ri - M(1.4); ls.push(b.ell(cx + r2 * Math.sin(an) - d / 2, cy - r2 * Math.cos(an) - d / 2, d, d, c, { name: 'Чимэглэл' })); }
    // төв: од + нэр + РД
    const iw = ri * 1.45, st = M(3.2), items = [];
    if (kind === 'seal' && hasLogo(g)) { const lg = b.logo(cx, 0, iw * 0.8, false, { align: 'center', maxH: ri * 0.55 }); items.push({ ls: lg.layers, h: lg.h }); }
    else items.push({ ls: [{ ...b.rect(cx - st / 2, 0, st, st, c), type: 'star5', name: 'Од' }], h: st });
    const nm = b.fit({ text: i.name.toUpperCase(), x: cx - iw / 2, y: 0, w: iw, family: g.F.b, weight: 800, align: 'center', color: c, lh: 1.05, name: 'Байгууллагын нэр' }, S(11), S(7), 2); items.push({ ls: [nm], h: nm._h });
    const rd = T(b, g, { text: `РД ${i.reg}`, x: cx - iw / 2, y: 0, w: iw, size: S(7.5), weight: 700, align: 'center', color: c, name: 'РД' }); items.push({ ls: [rd], h: rd._h });
    const gp = M(0.8), th = items.reduce((s, it) => s + it.h, 0) + gp * (items.length - 1); let y = cy - th / 2;
    for (const it of items) { const dy = y - Math.min(...it.ls.map((l) => l.y)); it.ls.forEach((l) => { l.y += dy; ls.push(l); }); y += it.h + gp; }
    return { bg: '#FFFFFF', layers: ls };
  };
  // анх stRound гэж нэрлэгдэж, print.js-ийн наалтны «Дугуй»-г дардаг байсан — нэрийг салгав
  L.smRound = { name: 'Тамга', print: true, f: (g, b) => (g.W / g.H > 1.6 ? stampRect(g, b, 'std') : stampRound(g, b, 'std')) };
  L.stSeal = { name: 'Тэмдэг · Ирсэн бичиг', print: true, f: (g, b) => (g.W / g.H > 1.6 ? stampRect(g, b, 'seal') : stampRound(g, b, 'seal')) };

  // ================= ҮНИЙН ШОШГО =================
  L.ptTag = { name: 'Үнийн шошго', print: true, f(g, b) {
    const { W, H, P, C } = g, mmH = (H / W) * g.mmW, z = Math.min(g.mmW / 60, mmH / 40), M = g.mm, Mz = MZ(g, z), S = SZ(g, z), a = solid(P.a1, '#C0392B'), ia = ink(a), mx = Mz(4), dk = P.dark ? P.ink : '#151515';
    const hb = Mz(9), ls = [b.rect(0, 0, W, hb, a, { name: 'Толгой' })], lg = b.logo(mx, 0, W * 0.45, lum0(a) < 0.55, { maxH: Mz(4.6) }); b.shift(lg.layers, 0, Math.max(M(3.6), (hb - lg.h) / 2 + Mz(0.4))); ls.push(...lg.layers);
    const sku = C.sku || '000001';
    if (C.o) { // хямдралын тэмдэг
      const n0 = parseFloat(String(C.o).replace(/[^\d.]/g, '')), n1 = parseFloat(String(C.p).replace(/[^\d.]/g, '')), pct = n0 > n1 ? Math.round((1 - n1 / n0) * 100) : 0, bt = pct ? `ХЯМДРАЛ −${pct}%` : 'ХЯМДРАЛ', bs = S(7), bwd = estW(bt, bs, 0.68) + Mz(3), bf = lum0(solid(P.a2, '#FFD400')) > 0.5 ? solid(P.a2, '#FFD400') : '#FFD400';
      const by = Math.max(M(3.6), (hb - bs * 1.9) / 2 + Mz(0.4)); ls.push({ ...b.rect(W - mx - bwd, by, bwd, bs * 1.9, bf), type: 'pill', name: 'Хямдрал дэвсгэр' });
      const bt0 = T(b, g, { text: bt, x: W - mx - bwd, y: 0, w: bwd, size: bs, weight: 800, align: 'center', color: '#151515', name: 'Хямдрал' }); bt0.y = by + (bs * 1.9 - bt0._h) / 2; ls.push(bt0);
    } else { const t = T(b, g, { text: `SKU ${sku}`, x: W * 0.5, y: 0, w: W * 0.5 - mx, size: S(7), weight: 700, align: 'right', color: alpha(ia, 0.9), name: 'SKU' }); t.y = Math.max(M(3.6), (hb - t._h) / 2 + Mz(0.4)); ls.push(t); }
    let y = hb + Mz(1.8);
    const nm = head(b, g, C.h, mx, y, W - 2 * mx, S(11), S(8), 2, { upper: false, color: dk }); ls.push(nm); y += nm._h + Mz(0.4);
    const sb = T(b, g, { text: C.o ? `${C.s}  ·  SKU ${sku}` : C.s, x: mx, y, w: W - 2 * mx, size: S(7), color: P.mute, name: 'Тайлбар' }); ls.push(sb); y += sb._h;
    // доод хэсэг: зураасан код (зүүн) + үнэ (баруун)
    const bw = Mz(22), bh = Mz(11.5), by = H - Math.max(M(4), mx) - bh, x1 = W - mx, px = mx + bw + Mz(3);
    const un = T(b, g, { text: C.u || '1 ширхэг', x: px, y: 0, w: x1 - px, size: S(7), align: 'right', color: P.mute, name: 'Нэгж үнэ' }); un.y = by + bh - un._h;
    const pr = b.fit({ text: C.p, x: px, y: 0, w: x1 - px, family: g.F.h, weight: 900, align: 'right', color: lum0(a) < 0.6 || !P.dark ? a : P.ink, lh: 1, name: 'Үнэ' }, S(24), S(11), 1); pr.y = un.y - pr._h - Mz(0.4);
    ls.push(codeLayer('ean13', ean13('865000' + String(sku).padStart(6, '0').slice(-6)), mx, by, bw, bh, { fill: '#000000', bg: '#FFFFFF', name: 'Зураасан код' }), pr, un);
    if (C.o) { const os = S(8), ot = T(b, g, { text: C.o, x: px, y: 0, w: x1 - px, size: os, align: 'right', color: P.mute, name: 'Хуучин үнэ' }); ot.y = pr.y - ot._h; const sw = Math.min(x1 - px, estW(C.o, os)); ls.push(ot, b.rect(x1 - sw, ot.y + ot._h * 0.5, sw, Math.max(1.5, os * 0.08), P.mute, { name: 'Зураас' })); }
    // босоо том шошгонд дунд хэсэгт бүтээгдэхүүний зураг
    const top = C.o ? pr.y - S(8) * 1.2 : pr.y, room = Math.min(by, top) - Mz(3) - (y + Mz(3));
    if (H > W && room > Mz(16)) ls.push(b.photo(0, mx, y + Mz(3), W - 2 * mx, room, { radius: Mz(1.5), name: 'Зураг' }));
    return { bg: P.bg, layers: ls };
  } };

  // ================= СЭТГҮҮЛИЙН НҮҮР =================
  L.mgCover = { name: 'Сэтгүүл', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, m = Math.max(60, M(10));
    const ls = [b.photo(0, 0, 0, W, H, { name: 'Нүүр зураг' }), b.rect(0, H * 0.6, W, H * 0.4, alpha('#000000', 0.35), { name: 'Бүдэг' })];
    const mt = b.fit({ text: C.h, x: m, y: Math.max(40, M(8)), w: W - 2 * m, family: g.F.h, weight: 900, upper: true, color: '#FFFFFF', align: 'center', lh: 1, name: 'Сэтгүүлийн нэр' }, 220, 60, 1); ls.push(mt);
    ls.push(T(b, g, { text: C.k, x: m, y: mt.y + mt._h + 16, w: W - 2 * m, size: 26, weight: 700, ls: 0.2, color: '#FFFFFF', align: 'center', name: 'Дугаар' }));
    const st = stack([G(head(b, g, C.s, m, 0, W * 0.7, 76, 30, 3, { color: '#FFFFFF' }), 24), ...(C.l || []).map((t) => G(T(b, g, { text: '— ' + t, x: m, y: 0, w: W * 0.7, size: 30, weight: 600, color: '#FFFFFF', name: 'Нийтлэл' }), 14))], 0);
    b.fitIn(st.layers, H * 0.62, H - m - 60); ls.push(...st.layers, ...b.logo(W - m - 200, H - m - 40, 200, true, { maxH: 44 }).layers);
    return { bg: '#222222', layers: ls };
  } };

  // ================= НОМЫН ХАВТАС =================
  L.bkCover = { name: 'Номын хавтас', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), m = Math.max(90, M(12)), ic = ink(a);
    const ls = [b.rect(0, 0, W, H, a, { name: 'Дэвсгэр' }), b.photo(0, m, H * 0.3, W - 2 * m, H * 0.42, { radius: 8, name: 'Зураг' })];
    ls.push(T(b, g, { text: C.a.toUpperCase(), x: m, y: Math.max(90, M(12)), w: W - 2 * m, size: Math.max(S(9), 30), weight: 700, ls: 0.2, color: alpha(ic, 0.85), align: 'center', name: 'Зохиогч' }));
    ls.push(head(b, g, C.h, m, H * 0.76, W - 2 * m, 110, Math.max(40, S(14)), 2, { color: ic, align: 'center' }), T(b, g, { text: C.s, x: m, y: H - Math.max(120, M(16)), w: W - 2 * m, size: Math.max(S(9), 30), color: alpha(ic, 0.75), align: 'center', name: 'Төрөл' }));
    return { bg: a, layers: ls };
  } };
  // ар тал: товч агуулга + ISBN зураасан код (978…)
  const isbn = '9789997300' + '01', isbnCode = ean13(isbn), isbnTxt = `ISBN ${isbnCode.slice(0, 3)}-${isbnCode.slice(3, 8)}-${isbnCode.slice(8, 9)}-${isbnCode.slice(9, 12)}-${isbnCode.slice(12)}`;
  const backPanel = (g, b, x0, pw, ls) => {
    const { H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ic = ink(a), mx = Math.max(M(14), pw * 0.1), w = pw - 2 * mx;
    const t = T(b, g, { text: C.h, x: x0 + mx, y: Math.max(M(18), H * 0.1), w, size: S(16), weight: 800, family: g.F.h, color: ic, name: 'Ар · гарчиг' });
    const bl = T(b, g, { text: C.b || C.s, x: x0 + mx, y: t.y + t._h + M(5), w, size: S(10), lh: 1.45, color: alpha(ic, 0.88), name: 'Товч агуулга' });
    const bw = M(40), bh = M(27), bx = x0 + pw - mx - bw, by = H - Math.max(M(16), H * 0.07) - bh;
    ls.push(t, bl, b.rect(bx, by, bw, bh, '#FFFFFF', { radius: M(1), name: 'ISBN дэвсгэр' }), T(b, g, { text: isbnTxt, x: bx, y: by + M(1.5), w: bw, size: S(7.5), weight: 600, align: 'center', color: '#151515', name: 'ISBN' }), codeLayer('ean13', isbnCode, bx + M(2.5), by + M(5.5), bw - M(5), bh - M(7), { fill: '#000000', name: 'ISBN код' }));
    const lg = b.logo(x0 + mx, 0, Math.min(w * 0.4, M(40)), lum0(a) < 0.55, { maxH: M(9) }); b.shift(lg.layers, 0, by + bh - lg.h); ls.push(...lg.layers);
  };
  L.bkBack = { name: 'Ар тал', print: true, f(g, b) {
    const { W, H, P } = g, a = solid(P.a1, '#333333'), ls = [b.rect(0, 0, W, H, a, { name: 'Дэвсгэр' })];
    backPanel(g, b, 0, W, ls);
    return { bg: a, layers: ls };
  } };
  // бүтэн хавтас: ар | нуруу | нүүр (нурууны өргөн = нийт − 2 × A/B хуудасны өргөн)
  L.bkWrap = { name: 'Бүтэн хавтас', print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ic = ink(a), mmH = (H / W) * g.mmW;
    let pnl = Math.round(mmH / Math.SQRT2), sp = g.mmW - 2 * pnl; if (sp < 5 || sp > 60) { sp = 12; pnl = (g.mmW - sp) / 2; }
    const P1 = M(pnl), SP = M(sp), fx = P1 + SP, mx = Math.max(M(14), P1 * 0.1), fw = W - fx - 2 * mx;
    const ls = [b.rect(0, 0, W, H, a, { name: 'Дэвсгэр' }), b.rect(P1, 0, SP, H, alpha('#000000', 0.18), { name: 'Нуруу' })];
    backPanel(g, b, 0, P1, ls);
    // нүүр
    ls.push(b.photo(0, fx + mx, H * 0.28, fw, H * 0.42, { radius: M(1), name: 'Зураг' }), T(b, g, { text: C.a.toUpperCase(), x: fx + mx, y: Math.max(M(18), H * 0.09), w: fw, size: S(12), weight: 700, ls: 0.2, color: alpha(ic, 0.85), align: 'center', name: 'Зохиогч' }));
    ls.push(head(b, g, C.h, fx + mx, H * 0.75, fw, S(46), S(16), 2, { color: ic, align: 'center' }), T(b, g, { text: C.s, x: fx + mx, y: H - Math.max(M(18), H * 0.08), w: fw, size: S(12), color: alpha(ic, 0.75), align: 'center', name: 'Төрөл' }));
    // нуруу: 90° эргүүлсэн гарчиг, зохиогч
    const ss = Math.max(S(7), Math.min(S(12), SP * 0.42)), cx = P1 + SP / 2;
    const st = T(b, g, { text: C.h, x: cx - H * 0.27, y: 0, w: H * 0.54, size: ss, weight: 800, align: 'center', lh: 1, color: ic, name: 'Нуруу · гарчиг' }); st.y = H * 0.6 - st._h / 2; st.rot = 90;
    const sa = T(b, g, { text: C.a, x: cx - H * 0.13, y: 0, w: H * 0.26, size: Math.max(S(7), ss * 0.8), weight: 600, align: 'center', lh: 1, color: alpha(ic, 0.85), name: 'Нуруу · зохиогч' }); sa.y = H * 0.2 - sa._h / 2; sa.rot = 90;
    ls.push(st, sa);
    return { bg: a, layers: ls };
  } };

  // ================= НЭХЭМЖЛЭХ · МАЯГТ =================
  const formHead = (b, g, ls, x0, x1, y, title, num, a, S, M) => { // лого/нэр (зүүн) + гарчиг, дугаар (баруун)
    const i = info(g), cw = x1 - x0; let ly = y;
    if (hasLogo(g)) { const lg = b.logo(x0, y, cw * 0.4, false, { maxH: M(11) }); ls.push(...lg.layers); ly += lg.h + M(1); }
    const on0 = T(b, g, { text: i.legal, x: x0, y: ly, w: cw * 0.5, size: S(hasLogo(g) ? 8.5 : 11), weight: 800, color: '#151515', name: 'Байгууллагын нэр' }); ls.push(on0); ly += on0._h;
    const rd = T(b, g, { text: `РД: ${i.reg}`, x: x0, y: ly, w: cw * 0.5, size: S(8), color: '#555555', name: 'РД' }); ls.push(rd); ly += rd._h;
    const tt = b.fit({ text: title, x: x0 + cw * 0.45, y, w: cw * 0.55, family: g.F.h, weight: 900, align: 'right', color: a, lh: 1.05, name: 'Гарчиг' }, S(17), S(11), 1);
    const nt = T(b, g, { text: num, x: x0 + cw * 0.55, y: tt.y + tt._h + M(1), w: cw * 0.45, size: S(9.5), weight: 800, ls: 0.05, align: 'right', color: '#151515', name: 'Дугаар' }); ls.push(tt, nt);
    return Math.max(ly, nt.y + nt._h);
  };
  // хүснэгт: cols = [[гарчиг, өргөний хувь, align]]; босоо/хэвтээ шугамтай
  const table = (b, g, ls, x0, y, w, cols, rows, rh, a, S, M, o = {}) => {
    const ia = ink(a), lc = '#8A8A8A', th = hair(g), xs = []; let cx = x0; for (const [, f] of cols) { xs.push(cx); cx += w * f; }
    const hs = cols.map(([t], k) => T(b, g, { text: t, x: xs[k] + M(1), y: 0, w: w * cols[k][1] - M(2), size: S(o.hs || 7.5), weight: 700, align: 'center', lh: 1.1, color: ia, name: 'Багана' }));
    const hh = Math.max(...hs.map((t) => t._h)) + M(2.6), yb = y + hh + rows * rh;
    ls.push(b.rect(x0, y, w, yb - y, 'none', { stroke: lc, strokeW: th, name: 'Хүснэгтийн хүрээ' }), b.rect(x0, y, w, hh, a, { name: 'Хүснэгтийн толгой' })); hs.forEach((t) => { t.y = y + (hh - t._h) / 2; ls.push(t); });
    for (let r = 1; r <= rows; r++) ls.push(b.rect(x0, y + hh + r * rh - th / 2, w, th, lc, { name: 'Мөр' }));
    for (let k = 1; k < cols.length; k++) ls.push(b.rect(xs[k] - th / 2, y + hh, th, rows * rh, lc, { name: 'Босоо шугам' }));
    if (o.num) for (let r = 0; r < rows; r++) { const t = T(b, g, { text: String(r + 1), x: xs[0], y: 0, w: w * cols[0][1], size: S(7.5), align: 'center', color: '#9A9A9A', name: 'Мөрийн дугаар' }); t.y = y + hh + r * rh + (rh - t._h) / 2; ls.push(t); }
    return { end: yb, xs, hh };
  };
  L.fmInvoice = { name: 'Нэхэмжлэх', need: ['inv'], print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), i = info(g), a = deep(P), q = !!C.q, x0 = M(12), x1 = W - M(12), cw = x1 - x0, dk = '#151515', mu = '#555555', ls = [];
    let y = formHead(b, g, ls, x0, x1, M(10), C.h, C.n, a, S, M) + M(3.5);
    const d1 = T(b, g, { text: 'Огноо: ______ оны ___ сарын ___', x: x0, y, w: cw * 0.5, size: S(8.5), color: dk, name: 'Огноо' }), d2 = T(b, g, { text: q ? 'Хүчинтэй хугацаа: ____.__.__ хүртэл' : 'Төлбөр төлөх хугацаа: ____.__.__', x: x0 + cw * 0.5, y, w: cw * 0.5, size: S(8.5), align: 'right', color: dk, name: 'Төлөх хугацаа' });
    ls.push(d1, d2); y += Math.max(d1._h, d2._h) + M(3);
    // нэхэмжлэгч / төлөгч
    const bw = (cw - M(4)) / 2, pad = M(2.5), mk2 = (bx, title, rows) => { const out = [T(b, g, { text: title, x: bx + pad, y: y + pad, w: bw - 2 * pad, size: S(7.5), weight: 800, ls: 0.08, color: a, name: 'Талын гарчиг' })]; let yy = out[0].y + out[0]._h + M(1); for (const [t, wt, n] of rows) { const l = T(b, g, { text: t, x: bx + pad, y: yy, w: bw - 2 * pad, size: S(8), weight: wt, color: wt > 600 ? dk : '#333333', name: n }); out.push(l); yy += l._h + M(0.4); } return { out, end: yy }; };
    const L1 = mk2(x0, q ? 'ҮНИЙН САНАЛ ӨГӨГЧ' : 'НЭХЭМЖЛЭГЧ', [[i.legal, 700, 'Нэхэмжлэгч'], [`РД: ${i.reg}`, 500, 'РД'], [`Хаяг: ${i.addr}`, 500, 'Хаяг'], [`Утас: ${i.phone}  ·  ${i.email}`, 500, 'Холбоо барих'], [`Банк: ${i.bank}`, 500, 'Банк'], [`Данс: ${i.acct}`, 700, 'Данс']]);
    const R1 = mk2(x0 + bw + M(4), q ? 'ХҮЛЭЭН АВАГЧ' : 'ТӨЛӨГЧ', [['Байгууллага: ____________________', 500, 'Төлөгч'], ['РД: ____________', 500, 'Төлөгчийн РД'], ['Хаяг: ________________________', 500, 'Төлөгчийн хаяг'], ['Утас: ____________', 500, 'Төлөгчийн утас'], [q ? 'Хүсэлтийн дугаар: ________' : 'Гэрээний дугаар: ________', 500, 'Гэрээ']]);
    const bh = Math.max(L1.end, R1.end) - y + pad;
    ls.push(b.rect(x0, y, bw, bh, 'none', { stroke: '#B5B5B5', strokeW: hair(g), radius: M(1), name: 'Хүрээ' }), b.rect(x0 + bw + M(4), y, bw, bh, 'none', { stroke: '#B5B5B5', strokeW: hair(g), radius: M(1), name: 'Хүрээ' }), ...L1.out, ...R1.out);
    y += bh + M(5);
    // доод блокийн өндөр: нийт дүн 3 мөр + үсгээр + гарын үсэг/тамга
    const rh = M(g.mmW > 180 ? 6.8 : 6.2), seal0 = M(24), bottom = H - M(10) - (3 * rh + M(4) + S(8.5) * 1.2 + M(7) + seal0);
    const cols = [['№', 0.06], ['Бараа, ажил үйлчилгээний нэр', 0.42], ['Хэмжих нэгж', 0.12], ['Тоо хэмжээ', 0.1], ['Нэгж үнэ', 0.15], ['Нийт үнэ', 0.15]];
    const hh0 = S(7.5) * 2.2 + M(2.6), rows = Math.max(4, Math.min(g.mmW > 180 ? 22 : 12, Math.floor((bottom - y - hh0) / rh)));
    const tb = table(b, g, ls, x0, y, cw, cols, rows, rh, a, S, M, { num: true });
    // нийт дүн (баруун 2 багана)
    let ty = tb.end; const lx = tb.xs[3], vx = tb.xs[5], vw = x1 - vx;
    for (const [t, wt] of [['Дүн:', 500], ['НӨАТ (10%):', 500], [q ? 'НИЙТ ҮНЭ:' : 'ТӨЛӨХ ДҮН:', 800]]) {
      const l = T(b, g, { text: t, x: lx, y: 0, w: vx - lx - M(2), size: S(8.5), weight: wt, align: 'right', color: dk, name: 'Дүн' }); l.y = ty + (rh - l._h) / 2;
      ls.push(b.rect(vx, ty, vw, rh, wt > 600 ? alpha(a, 0.1) : 'none', { stroke: '#8A8A8A', strokeW: hair(g), name: 'Дүнгийн нүд' }), l); ty += rh;
    }
    ty += M(4); ty = field(b, g, ls, 'Дүн үсгээр:', x0, ty, cw, S(8.5), { name: 'Дүн үсгээр' }) + M(7);
    ls.push(...seal(b, g, x0 + M(2), ty, seal0, S));
    const sx = x0 + seal0 + M(10), sw = x1 - sx;
    field(b, g, ls, 'Захирал:', sx, ty + M(3), sw * 0.62, S(8.5), { name: 'Захирал' }); ls.push(T(b, g, { text: '/ ____________ /', x: sx + sw * 0.62, y: ty + M(3), w: sw * 0.38, size: S(8.5), align: 'right', color: dk, name: 'Захирлын нэр' }));
    field(b, g, ls, 'Нягтлан бодогч:', sx, ty + M(13), sw * 0.62, S(8.5), { name: 'Нягтлан' }); ls.push(T(b, g, { text: '/ ____________ /', x: sx + sw * 0.62, y: ty + M(13), w: sw * 0.38, size: S(8.5), align: 'right', color: dk, name: 'Нягтлангийн нэр' }));
    ls.push(b.rect(0, H - M(2.5), W, M(2.5), a, { name: 'Доод зурвас' }));
    return { bg: '#FFFFFF', layers: ls };
  } };
  // зарлагын баримт (A5 суурьтай, A4-т томруулна)
  L.fmExpense = { name: 'Зарлагын баримт', need: ['exp'], print: true, f(g, b) {
    const { W, H, P, C } = g, mmH = (H / W) * g.mmW, z = Math.min(g.mmW / 148, mmH / 210), M = MZ(g, z), S = SZ(g, z), a = deep(P), x0 = M(12), x1 = W - M(12), cw = x1 - x0, dk = '#151515', ls = [];
    let y = formHead(b, g, ls, x0, x1, M(10), C.exp ? C.h : 'ЗАРЛАГЫН БАРИМТ', C.n, a, S, M) + M(4);
    const dt = T(b, g, { text: '______ оны ___ сарын ___', x: x0, y, w: cw, size: S(9), align: 'center', color: dk, name: 'Огноо' }); ls.push(dt); y += dt._h + M(4);
    const rows = ['Хүлээн авагч', 'Регистрийн дугаар', 'Гүйлгээний утга', 'Дүн (тоогоор), ₮', 'Дүн (үсгээр)', 'Хавсралт, хуудас', 'Дебет данс', 'Кредит данс'], lw = cw * 0.34, th = hair(g);
    const sigH = 3 * M(9.5) + S(8.5) * 1.2, rh = Math.max(M(10.5), Math.min(M(14), (H - M(12) - sigH - M(9) - y) / rows.length)); // мөрийн өндөр хуудсыг дүүргэнэ
    ls.push(b.rect(x0, y, cw, rows.length * rh, 'none', { stroke: '#8A8A8A', strokeW: th, name: 'Хүснэгтийн хүрээ' }), b.rect(x0, y, lw, rows.length * rh, alpha(a, 0.08), { name: 'Шошгоны багана' }));
    rows.forEach((t, k) => { const l = T(b, g, { text: t, x: x0 + M(2), y: 0, w: lw - M(4), size: S(8.5), weight: 600, color: dk, name: 'Мөр' }); l.y = y + k * rh + (rh - l._h) / 2; ls.push(l); if (k) ls.push(b.rect(x0, y + k * rh - th / 2, cw, th, '#8A8A8A', { name: 'Мөр' })); });
    ls.push(b.rect(x0 + lw - th / 2, y, th, rows.length * rh, '#8A8A8A', { name: 'Босоо шугам' }));
    y += rows.length * rh + M(9);
    const d = M(24); ls.push(...seal(b, g, x0, y, d, S));
    const sx = x0 + d + M(8), sw = x1 - sx;
    [['Зөвшөөрсөн, захирал:', 'Захирал'], ['Нягтлан бодогч:', 'Нягтлан'], ['Кассчин:', 'Кассчин'], ['Мөнгө хүлээн авсан:', 'Хүлээн авсан']].forEach(([t, n], k) => field(b, g, ls, t, sx, y + k * M(9.5), sw, S(8.5), { name: n }));
    ls.push(b.rect(0, H - M(2.5), W, M(2.5), a, { name: 'Доод зурвас' }));
    return { bg: '#FFFFFF', layers: ls };
  } };
  // ажлын захиалга (хэвлэх үйлдвэрийн)
  L.fmOrder = { name: 'Ажлын захиалга', need: ['ord'], print: true, f(g, b) {
    const { W, H, P, C } = g, mmH = (H / W) * g.mmW, z = Math.min(g.mmW / 148, mmH / 210), M = MZ(g, z), S = SZ(g, z), a = deep(P), i = info(g), x0 = M(10), x1 = W - M(10), cw = x1 - x0, dk = '#151515', mu = '#555555', th = hair(g), fs = S(8), gp = M(4), hw = (cw - gp) / 2;
    let ls = [], y = formHead(b, g, ls, x0, x1, M(9), C.ord ? C.h : 'АЖЛЫН ЗАХИАЛГА', C.n, a, S, M) + M(3);
    const fh = T(b, g, { text: 'Ж', x: 0, y: 0, w: M(10), size: fs })._h; // нэг мөрийн өндөр
    const sec = (t, sx = x0, sw = cw) => { const l = T(b, g, { text: t, x: sx, y, w: sw, size: fs, weight: 800, ls: 0.08, color: a, name: 'Хэсэг' }); ls.push(l, b.rect(sx, y + l._h + M(0.6), sw, th, a, { name: 'Зураас' })); return l._h + M(2.4); };
    const row2 = (l1, l2, n, wt = 500) => { const e = field(b, g, ls, l1, x0, y, hw, fs, { name: n, weight: wt }); field(b, g, ls, l2, x0 + hw + gp, y, hw, fs, { name: n }); y = e + M(2.2); };
    const row3 = (labs, n) => { const tw = (cw - 2 * gp) / 3; labs.forEach((t, k) => field(b, g, ls, t, x0 + k * (tw + gp), y, tw, fs, { weight: k === 0 ? 700 : 500, name: n })); y += fh + M(2.2); };
    // сонголтын нүднүүд: шошго (lw өргөнтэй) + нүд бүхий хувилбарууд
    const cb = (x, yy, label, lw, opts, n = 'Сонголт') => {
      if (label) ls.push(T(b, g, { text: label, x, y: yy, w: lw, size: fs, weight: 700, color: dk, name: n }));
      let cx = x + lw; const bs = M(2.8);
      for (const o of opts) { const ow = estW(o, fs) + M(2), t = T(b, g, { text: o, x: cx + bs + M(1.2), y: yy, w: ow, size: fs, color: dk, name: n }); ls.push(b.rect(cx, yy + (t._h - bs) / 2, bs, bs, 'none', { stroke: dk, strokeW: th, name: 'Нүд' }), t); cx += bs + M(1.2) + ow + M(1.2); }
      return yy + fh + M(2);
    };
    // ---- дээд: захиалагч, бүтээгдэхүүн
    y += sec('ЗАХИАЛАГЧ');
    row2('Нэр:', 'Байгууллага:', 'Захиалагч'); row2('Утас:', 'И-мэйл:', 'Захиалагч'); row2('Авсан огноо:', 'Өгөх огноо, цаг:', 'Захиалагч');
    y += M(1.2); y += sec('БҮТЭЭГДЭХҮҮН');
    row2('Бүтээгдэхүүн:', 'Тоо ширхэг:', 'Үзүүлэлт'); row2('Хэмжээ (мм):', 'Өнгө (4+0, 4+4):', 'Үзүүлэлт'); row2('Цаас, материал:', 'Жин (г/м²):', 'Үзүүлэлт');
    y = cb(x0, y, 'Дагавар ажил:', cw * 0.26, ['Ламинат', 'Огтлолт', 'Нугалаа', 'Үдээс']); y = cb(x0, y, '', cw * 0.26, ['Хэлбэр огтлол', 'Тоолуур', 'Булан']); y = cb(x0, y, 'Дизайн:', cw * 0.26, ['Бэлэн файл', 'Шинээр', 'Засвартай']);
    y = field(b, g, ls, 'Тайлбар:', x0, y, cw, fs, { name: 'Тайлбар' }) + M(2.2);
    // ---- доод хэсгийг (төлбөр, гарын үсэг, тасдах хэсэг) тусад нь байгуулж, хуудасны ёроолд буулгана
    const top = ls, yTop = y; ls = []; y = 0;
    y += sec('ТӨЛБӨР');
    row3(['Нийт үнэ:', 'Урьдчилгаа:', 'Үлдэгдэл:'], 'Төлбөр');
    y = cb(x0, y, 'Төлбөрийн хэлбэр:', cw * 0.26, ['Бэлэн', 'Дансаар', 'Карт', 'QPay', 'Нэхэмжлэх'], 'Төлбөрийн хэлбэр') + M(1.5);
    // гарын үсэг (3) + тамга
    const sd = M(15), sgw = (cw - sd - M(6) - 2 * gp) / 3, ly = y + sd * 0.5;
    [['Захиалагч', 'Захиалагч'], ['Хүлээн авсан', 'Хүлээн авсан'], ['Гүйцэтгэсэн', 'Гүйцэтгэсэн']].forEach(([t, n], k) => {
      const sx = x0 + k * (sgw + gp), c1 = T(b, g, { text: t, x: sx, y: ly + M(1.2), w: sgw, size: fs, weight: 700, align: 'center', color: dk, name: `Гарын үсэг · ${n}` });
      const c2 = T(b, g, { text: '/ нэр, гарын үсэг /', x: sx, y: c1.y + c1._h, w: sgw, size: S(7), align: 'center', color: mu, name: 'Гарын үсгийн тайлбар' });
      ls.push(b.rect(sx, ly, sgw, th, '#8A8A8A', { name: 'Гарын үсгийн мөр' }), c1, c2);
    });
    ls.push(...seal(b, g, x1 - sd, y, sd, S)); y += sd + M(3.5);
    // тасдах шугам + захиалагчийн хадгалах хэсэг
    ls.push(...dashH(b, M(1), y, W - M(2), hair(g, 0.3), '#8A8A8A', M(2), M(1.4), 'Тасдах шугам')); y += M(2.6);
    const s1 = T(b, g, { text: '✂  ЗАХИАЛАГЧИЙН ХАДГАЛАХ ХЭСЭГ', x: x0, y, w: cw * 0.65, size: S(7.5), weight: 800, ls: 0.06, color: a, name: 'Тасалбар' });
    const s2 = T(b, g, { text: C.n, x: x0 + cw * 0.6, y, w: cw * 0.4, size: S(9), weight: 800, ls: 0.05, align: 'right', color: dk, name: 'Дугаар' });
    ls.push(s1, s2); y += Math.max(s1._h, s2._h) + M(1.6);
    row2('Захиалагч:', 'Утас:', 'Тасалбар · захиалагч'); row2('Бүтээгдэхүүн:', 'Тоо ширхэг:', 'Тасалбар · бүтээгдэхүүн'); row2('Бэлэн болох огноо:', 'Хүлээн авсан:', 'Тасалбар · огноо');
    row3(['Нийт үнэ:', 'Урьдчилгаа:', 'Үлдэгдэл:'], 'Тасалбар · төлбөр');
    const s4 = T(b, g, { text: `Захиалгаа авахдаа энэ хэсгийг авчирна уу  ·  ${i.legal}  ·  ${i.phone}`, x: x0, y: y - M(0.6), w: cw, size: S(7), color: mu, name: 'Тасалбар · сануулга' }); ls.push(s4); y = s4.y + s4._h;
    const bot = ls, bh = y, yBot = H - M(7.5) - bh; b.shift(bot, 0, yBot); ls = top; y = yTop;
    // ---- дунд (уян өндөртэй): үйлдвэрлэл / гүйцэтгэл (зүүн) + загвар, ноорог (баруун)
    const lw = cw * 0.6, rx = x0 + lw + gp, rw = x1 - rx, mEnd = yBot - M(3.5);
    y += M(1.2); const sh = sec('ҮЙЛДВЭРЛЭЛ / ГҮЙЦЭТГЭЛ', x0, lw); sec('ЗАГВАР / НООРОГ', rx, rw); y += sh;
    const bx0 = y;
    const lh2 = (lw - M(3)) / 2, pair = (l1, n1, l2, n2) => { const e = field(b, g, ls, l1, x0, y, l2 ? lh2 : lw, fs, { name: n1 }); if (l2) field(b, g, ls, l2, x0 + lh2 + M(3), y, lh2, fs, { name: n2 }); y = e + M(2.2); };
    pair('Хариуцсан:', 'Хариуцсан ажилтан', 'Машин:', 'Машин'); pair('Эхэлсэн:', 'Эхэлсэн', 'Дууссан:', 'Дууссан'); pair('Хэвлэсэн:', 'Хэвлэсэн тоо', 'Гологдол:', 'Гологдол');
    ls.push(T(b, g, { text: 'Хяналт:', x: x0, y, w: lw, size: fs, weight: 700, color: dk, name: 'Хяналт' })); y += fh + M(1.4);
    const yk = y; [['Эх бэлтгэл батлагдсан', 'Тоо ширхэг тулгасан'], ['Өнгө шалгасан', 'Савлаж, хүлээлгэсэн']].forEach((col, k) => { let yy = yk; for (const o of col) yy = cb(x0 + M(1) + k * (lh2 + M(3)), yy, '', 0, [o], 'Хяналт'); y = yy; });
    // зүүн баганын үлдсэн зайд тэмдэглэлийн мөрүүд
    for (let ny = y + M(5); ny <= mEnd; ny += M(6)) ls.push(b.rect(x0, ny, lw, th, '#B5B5B5', { name: 'Тэмдэглэлийн мөр' }));
    ls.push(b.rect(rx, bx0, rw, Math.max(M(20), mEnd - bx0), 'none', { stroke: '#8A8A8A', strokeW: th, radius: M(1), name: 'Ноорог зурах хүрээ' }));
    const nh = T(b, g, { text: 'хэмжээг мм-ээр тэмдэглэнэ', x: rx, y: 0, w: rw - M(2), size: S(7), align: 'right', color: '#9A9A9A', name: 'Ноорог · тайлбар' }); nh.y = mEnd - nh._h - M(1.2); ls.push(nh);
    ls.push(...bot, b.rect(0, H - M(2.5), W, M(2.5), a, { name: 'Доод зурвас' }));
    return { bg: '#FFFFFF', layers: ls };
  } };

  // ================= КАССЫН БАРИМТ · ЗАХИАЛГЫН ХУУДАС =================
  L.rcCash = { name: 'Кассын баримт', need: ['cash'], print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, i = info(g), a = deep(P), dk = '#151515', mu = '#555555', wide = W > H, ls = [];
    const mmH = (H / W) * g.mmW, z = wide ? Math.min(g.mmW / 175, mmH / 125) : Math.min(g.mmW / 105, mmH / 148), S = SZ(g, z), Mz = MZ(g, z), mx = Math.max(M(5), Mz(5));
    // үндсэн хэсэг ба тасалбарын хүрээ
    const main = wide ? { x: mx, y: mx, w: W * 0.66 - 2 * mx, h: H - 2 * mx } : { x: mx, y: mx, w: W - 2 * mx, h: H * 0.66 - 2 * mx };
    const stub = wide ? { x: W * 0.66 + mx, y: mx, w: W * 0.34 - 2 * mx, h: H - 2 * mx } : { x: mx, y: H * 0.66 + mx, w: W - 2 * mx, h: H * 0.34 - 2 * mx };
    ls.push(...(wide ? dashV(b, W * 0.66, M(1), H - M(2), hair(g, 0.3), '#8A8A8A', M(2), M(1.4), 'Цоолтуур') : dashH(b, M(1), H * 0.66, W - M(2), hair(g, 0.3), '#8A8A8A', M(2), M(1.4), 'Цоолтуур')));
    // үндсэн
    let y = main.y; const { x, w } = main;
    const on0 = T(b, g, { text: `${i.legal}  ·  РД ${i.reg}`, x, y, w: w * 0.62, size: S(7.5), weight: 700, color: dk, name: 'Байгууллага' }), nt = T(b, g, { text: C.n, x: x + w * 0.62, y, w: w * 0.38, size: S(9), weight: 800, ls: 0.05, align: 'right', color: dk, name: 'Дугаар' });
    ls.push(on0, nt); y += Math.max(on0._h, nt._h) + Mz(2.2);
    const tt = b.fit({ text: C.h, x, y, w, family: g.F.h, weight: 900, align: 'center', color: a, lh: 1.05, name: 'Гарчиг' }, S(12), S(8.5), 1); ls.push(tt); y += tt._h + Mz(0.8);
    const dt = T(b, g, { text: '______ оны ___ сарын ___', x, y, w, size: S(8), align: 'center', color: dk, name: 'Огноо' }); ls.push(dt); y += dt._h + Mz(2.6);
    for (const [t, n] of [[`${C.p}:`, 'Төлөгч'], ['Регистрийн дугаар:', 'Төлөгчийн РД']]) y = field(b, g, ls, t, x, y, w, S(8), { name: n }) + Mz(2.4);
    // дүнгийн хүснэгт: үлдсэн зайд багтах мөрийн тоо
    const foot = 3 * (S(8) * 1.15 + Mz(2.4)), rh = Mz(5.6), hh0 = S(7.5) * 1.1 + Mz(2.6), nr = Math.max(2, Math.min(8, Math.floor((main.y + main.h - foot - y - hh0) / rh) - 1));
    const tb = table(b, g, ls, x, y, w, [['№', 0.1], ['Гүйлгээний утга', 0.6], ['Дүн, ₮', 0.3]], nr, rh, a, S, Mz, { num: true });
    const tl = T(b, g, { text: 'НИЙТ:', x, y: 0, w: tb.xs[2] - x - Mz(2), size: S(8), weight: 800, align: 'right', color: dk, name: 'Нийт' }); tl.y = tb.end + (rh - tl._h) / 2;
    ls.push(b.rect(tb.xs[2], tb.end, x + w - tb.xs[2], rh, alpha(a, 0.1), { stroke: '#8A8A8A', strokeW: hair(g), name: 'Дүнгийн нүд' }), tl); y = tb.end + rh + Mz(2.4);
    y = field(b, g, ls, 'Дүн (үсгээр):', x, y, w, S(8), { name: 'Дүн үсгээр' }) + Mz(2.4); const sw = (w - Mz(4)) / 2;
    field(b, g, ls, 'Нягтлан:', x, y, sw, S(7.5), { name: 'Нягтлан' }); y = field(b, g, ls, 'Кассчин:', x + sw + Mz(4), y, sw, S(7.5), { name: 'Кассчин' }) + Mz(2.4);
    field(b, g, ls, `${C.p}:`, x, y, sw, S(7.5), { name: 'Гарын үсэг' });
    // тасалбар
    let sy = stub.y; const { x: tx, w: tw } = stub;
    const s1 = T(b, g, { text: 'ТАСАЛБАР', x: tx, y: sy, w: tw * 0.55, size: S(8), weight: 800, ls: 0.1, color: a, name: 'Тасалбар' }), s2 = T(b, g, { text: C.n, x: tx + tw * 0.45, y: sy, w: tw * 0.55, size: S(8.5), weight: 800, align: 'right', color: dk, name: 'Дугаар' });
    ls.push(s1, s2); sy += Math.max(s1._h, s2._h) + Mz(2);
    const half = !wide, cw2 = half ? (tw - Mz(4)) / 2 : tw, rowsS = [[`${C.p}:`, 'Тасалбар · хэнээс'], ['Дүн, ₮:', 'Тасалбар · дүн'], ['Огноо:', 'Тасалбар · огноо'], ['Кассчин:', 'Тасалбар · кассчин']];
    rowsS.forEach(([t, n], k) => { const cx = half && k % 2 ? tx + cw2 + Mz(4) : tx; const e = field(b, g, ls, t, cx, sy, cw2, S(7.5), { name: n }); if (!half || k % 2) sy = e + Mz(2.4); });
    const ut = field(b, g, ls, 'Гүйлгээний утга:', tx, sy, half ? tw - Mz(22) : tw, S(7.5), { name: 'Тасалбар · утга' }) + Mz(2.4), sd = Math.min(Mz(18), stub.y + stub.h - (half ? sy : ut));
    if (sd > Mz(11)) ls.push(...seal(b, g, half ? tx + tw - sd : tx + (tw - sd) / 2, half ? stub.y + stub.h - sd : ut + Mz(1), sd, S));
    return { bg: '#FFFFFF', layers: ls };
  } };
  L.rcOrder = { name: 'Захиалгын хуудас', need: ['ord'], print: true, f(g, b) {
    const { W, H, P, C } = g, M = g.mm, i = info(g), a = deep(P), dk = '#151515', mmH = (H / W) * g.mmW, z = W > H ? Math.min(g.mmW / 148, mmH / 105) : Math.min(g.mmW / 105, mmH / 148), S = SZ(g, z), Mz = MZ(g, z), mx = Math.max(M(5), Mz(5)), x0 = mx, x1 = W - mx, cw = x1 - x0, ls = [];
    let y = mx;
    const lg = hasLogo(g) ? b.logo(x0, y, cw * 0.4, false, { maxH: Mz(7) }) : { h: 0, layers: [T(b, g, { text: i.name, x: x0, y, w: cw * 0.55, size: S(9.5), weight: 800, color: dk, name: 'Лого' })] };
    ls.push(...lg.layers); const nt = T(b, g, { text: C.n, x: x0 + cw * 0.55, y, w: cw * 0.45, size: S(9), weight: 800, ls: 0.05, align: 'right', color: dk, name: 'Дугаар' }); ls.push(nt);
    y = Math.max(y + (lg.h || lg.layers[0]._h), nt.y + nt._h) + Mz(2);
    const tt = b.fit({ text: C.h, x: x0, y, w: cw, family: g.F.h, weight: 900, align: 'center', color: a, lh: 1.05, name: 'Гарчиг' }, S(12), S(8.5), 1); ls.push(tt); y += tt._h + Mz(2.4);
    const hw = (cw - Mz(4)) / 3;
    ['Ширээ:', 'Зочин:', 'Ажилтан:'].forEach((t, k) => field(b, g, ls, t, x0 + k * (hw + Mz(2)), y, hw, S(7.5), { name: 'Талбар' })); y += S(7.5) * 1.15 + Mz(2.4);
    field(b, g, ls, 'Огноо:', x0, y, cw * 0.55, S(7.5), { name: 'Огноо' }); field(b, g, ls, 'Цаг:', x0 + cw * 0.6, y, cw * 0.4, S(7.5), { name: 'Цаг' }); y += S(7.5) * 1.15 + Mz(3);
    const rh = Mz(6.2), foot = S(8.5) * 1.2 * 2 + Mz(10), rows = Math.max(4, Math.min(14, Math.floor((H - mx - foot - y - S(7.5) * 2.2 - Mz(2.6)) / rh)));
    const tb = table(b, g, ls, x0, y, cw, [['№', 0.08], ['Нэр', 0.46], ['Тоо', 0.12], ['Үнэ', 0.17], ['Дүн', 0.17]], rows, rh, a, S, Mz, { num: true });
    y = tb.end + Mz(2.5);
    const tl = T(b, g, { text: 'НИЙТ ДҮН:', x: x0, y, w: tb.xs[4] - x0 - Mz(2), size: S(8.5), weight: 800, align: 'right', color: dk, name: 'Нийт' }); ls.push(b.rect(tb.xs[4], y - Mz(1), x1 - tb.xs[4], tl._h + Mz(2), alpha(a, 0.1), { stroke: '#8A8A8A', strokeW: hair(g), name: 'Дүнгийн нүд' }), tl);
    y += tl._h + Mz(4); const sw = (cw - Mz(4)) / 2;
    field(b, g, ls, 'Захиалагч:', x0, y, sw, S(7.5), { name: 'Гарын үсэг' }); field(b, g, ls, 'Хүлээн авсан:', x0 + sw + Mz(4), y, sw, S(7.5), { name: 'Гарын үсэг' });
    return { bg: '#FFFFFF', layers: ls };
  } };

  // ================= ТЭМДЭГЛЭЛИЙН ДЭВТЭР =================
  const npFrame = (g, b, ls) => { // толгой (лого, гарчиг, огноо) + хөл (холбоо барих); буцаах: [дээд, доод] хил
    const { W, H, P, C } = g, M = g.mm, S = SZ(g), i = info(g), a = solid(P.a1, '#333333'), mx = M(8), dk = P.dark ? P.ink : '#151515';
    const lg = b.logo(mx, M(7), W * 0.42, P.dark, { maxH: M(9) }); ls.push(...lg.layers);
    const tt = T(b, g, { text: C.h, x: W * 0.45, y: M(7), w: W * 0.55 - mx, size: S(11), weight: 800, family: g.F.h, align: 'right', color: lum0(a) < 0.6 || P.dark ? a : dk, name: 'Гарчиг' });
    const dt = T(b, g, { text: 'Огноо: ____.__.__', x: W * 0.45, y: tt.y + tt._h + M(1), w: W * 0.55 - mx, size: S(8), align: 'right', color: P.mute, name: 'Огноо' });
    const hy = Math.max(M(7) + lg.h, dt.y + dt._h) + M(3); ls.push(tt, dt, b.rect(mx, hy, W - 2 * mx, M(0.6), a, { name: 'Зураас' }));
    const ft = T(b, g, { text: [i.phone, i.web, i.addr].join('  ·  '), x: mx, y: 0, w: W - 2 * mx, size: S(7), align: 'center', color: P.mute, name: 'Холбоо барих' }); ft.y = H - M(6) - ft._h; ls.push(ft, b.rect(0, H - M(2.2), W, M(2.2), a, { name: 'Доод зурвас' }));
    return [hy + M(4), ft.y - M(3)];
  };
  L.npLined = { name: 'Шугамтай', need: ['note'], print: true, f(g, b) {
    const { W, P } = g, M = g.mm, ls = [], [y0, y1] = npFrame(g, b, ls), lc = alpha(solid(P.ink, '#000000'), 0.22), step = M(8);
    ls.push(b.rect(M(18), y0 - M(2), Math.max(1, M(0.3)), y1 - y0 + M(2), alpha(solid(P.a1, '#C0392B'), 0.6), { name: 'Захын шугам' }));
    for (let y = y0 + step; y <= y1; y += step) ls.push(b.rect(M(8), y, W - M(16), Math.max(1, M(0.2)), lc, { name: 'Мөр' }));
    return { bg: P.bg, layers: ls };
  } };
  L.npTodo = { name: 'Хийх ажил', need: ['todo'], print: true, f(g, b) {
    const { W, P } = g, M = g.mm, S = SZ(g), ls = [], [y0, y1] = npFrame(g, b, ls), lc = alpha(solid(P.ink, '#000000'), 0.22), step = M(8), a = solid(P.a1, '#333333'), mx = M(8);
    const pt = T(b, g, { text: 'ӨНӨӨДРИЙН 3 ЧУХАЛ АЖИЛ', x: mx, y: y0, w: W - 2 * mx, size: S(8), weight: 800, ls: 0.1, color: P.dark ? P.ink : a, name: 'Чухал' }); ls.push(pt);
    let y = pt.y + pt._h + M(1.5); ls.push(b.rect(mx, y, W - 2 * mx, 3 * step, alpha(solid(P.a1, '#333333'), 0.08), { radius: M(1.5), name: 'Чухал хэсэг' }));
    for (let k = 0; k < 3; k++) { const t = T(b, g, { text: `${k + 1}.`, x: mx + M(2), y: 0, w: M(6), size: S(9), weight: 800, color: P.dark ? P.ink : a, name: 'Дугаарлалт' }); t.y = y + k * step + step - t._h - M(1); ls.push(t, b.rect(mx + M(9), y + (k + 1) * step - M(1.2), W - 2 * mx - M(12), Math.max(1, M(0.2)), lc, { name: 'Мөр' })); }
    y += 3 * step + M(5); const bs = M(3.6);
    for (; y + step <= y1; y += step) ls.push(b.rect(mx, y + step - bs - M(1.6), bs, bs, 'none', { stroke: alpha(solid(P.ink, '#000000'), 0.55), strokeW: Math.max(1.2, M(0.25)), radius: M(0.5), name: 'Нүд' }), b.rect(mx + bs + M(3), y + step - M(1.2), W - 2 * mx - bs - M(3), Math.max(1, M(0.2)), lc, { name: 'Мөр' }));
    return { bg: P.bg, layers: ls };
  } };

  // ================= ШИРЭЭНИЙ ПАЙЗ (2 тал: дээд тал 180° эргэсэн) =================
  const tent = (g, b, face) => {
    const { W, H } = g, fh = H / W > 1.2 ? H / 3 : H / 2, up = face(fh, fh), dn = face(fh, fh);
    // дээд тал: нугалах шугамын (y = fh) эсрэг талд толин тусгал + 180°
    dn.forEach((l) => { const h = l._h ?? l.h ?? 0; l.x = W - (l.x + l.w); l.y = 2 * fh - (l.y + h); l.rot = ((l.rot || 0) + 180) % 360; });
    return [...dn, ...up];
  };
  L.ntName = { name: 'Нэр төвд', print: true, f(g, b) {
    const { W, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), i = info(g), dk = P.dark ? P.ink : '#151515';
    const face = (y0, fh) => {
      const out = [b.rect(0, y0 + fh - M(5), W, M(5), a, { name: 'Доод тууз' }), b.rect(W / 2 - M(15), y0 + M(9), M(30), M(0.8), a, { name: 'Зураас' })];
      const lg = b.logo(W / 2, y0 + fh - M(5) - M(4) - M(7), W * 0.4, P.dark, { align: 'center', maxH: M(7) }); out.push(...lg.layers);
      const nm = b.fit({ text: C.nm, x: M(15), y: 0, w: W - M(30), family: g.F.h, weight: g.F.hw, align: 'center', color: dk, lh: 1.05, name: 'Нэр' }, S(54), S(22), 1);
      const ti = T(b, g, { text: C.ti, x: M(15), y: 0, w: W - M(30), size: S(15), weight: 600, align: 'center', color: P.mute, name: 'Албан тушаал' });
      const th = nm._h + M(2) + ti._h, top = y0 + M(12), bot = y0 + fh - M(5) - M(4) - lg.h - M(3); nm.y = top + Math.max(0, (bot - top - th) / 2); ti.y = nm.y + nm._h + M(2);
      out.push(nm, ti); return out;
    };
    return { bg: P.bg, layers: tent(g, b, face) };
  } };
  L.ntBand = { name: 'Өнгөт тууз', print: true, f(g, b) {
    const { W, P, C } = g, M = g.mm, S = SZ(g), a = solid(P.a1, '#333333'), ia = ink(a), dk = P.dark ? P.ink : '#151515', i = info(g), bw = W * 0.28;
    const face = (y0, fh) => {
      const out = [b.rect(0, y0, bw, fh, a, { name: 'Өнгөт хэсэг' })], lg = b.logo(bw / 2, 0, bw - M(16), lum0(a) < 0.55, { align: 'center', maxH: Math.min(M(20), fh * 0.3) }); b.shift(lg.layers, 0, y0 + (fh - lg.h) / 2); out.push(...lg.layers);
      const x = bw + M(10), w = W - x - M(12);
      const nm = b.fit({ text: C.nm, x, y: 0, w, family: g.F.h, weight: g.F.hw, color: dk, lh: 1.05, name: 'Нэр' }, S(46), S(20), 2);
      const ti = T(b, g, { text: C.ti, x, y: 0, w, size: S(14), weight: 600, color: lum0(a) < 0.6 ? a : P.mute, name: 'Албан тушаал' });
      const on0 = T(b, g, { text: i.name, x, y: 0, w, size: S(9), color: P.mute, name: 'Байгууллага' });
      const th = nm._h + M(3) + ti._h + M(2) + on0._h; nm.y = y0 + (fh - th) / 2; ti.y = nm.y + nm._h + M(3); on0.y = ti.y + ti._h + M(2);
      out.push(nm, ti, on0); return out;
    };
    return { bg: P.bg, layers: tent(g, b, face) };
  } };
  return L;
}
