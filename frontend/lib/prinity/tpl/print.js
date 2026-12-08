/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Хэвлэлийн бүтээгдэхүүний загвар: нэрийн хуудас, меню (хоол, үйлчилгээ), флаер, брошур (3 нугалаа),
// гарын авлага, постер, ролл-ап, бэлгийн карт, өргөмжлөл, урилга, наалт — хэвлэлийн мм хэмжээгээр.
// Загварчлал бүр gen.js-ийн mk() барилгын хэсгүүдийг ашиглана (бүх давхарга засварлах боломжтой).

import { STD_SIZES, STD_GROUP_OF } from './printstd.js';
import { codeLayer } from '../codes.js';
import { measureText, fontOf } from '../layers.js';

// холбоо барих мөрийн минимал шугаман икон (давхаргын нэрээр)
const ICO = { 'Утас': 'phoneL', 'Имэйл': 'mailL', 'Вэб': 'webL', 'Хаяг': 'pinL' };
const MC = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
// текстийн хамгийн урт мөрийн өргөн
const textW = (l) => { if (!MC) return l.w; MC.save(); MC.font = fontOf(l); MC.letterSpacing = `${(l.ls || 0) * l.size}px`; const r = Math.max(0, ...measureText(MC, l).lines.map((t) => MC.measureText(t).width)); MC.restore(); return r; };
// эхний мөрийн том үсгийн босоо хүрээ (давхаргын y-ээс): [дээд, доод]
const capY = (l) => {
  const s = l.size || 64, off = (s * (l.lh || 1.15) - s * 1.18) / 2;
  if (!MC) return [off + s * 0.27, off + s * 0.97];
  MC.save(); MC.font = fontOf({ ...l, text: 'H' }); MC.textBaseline = 'top'; const m = MC.measureText('H'); MC.restore();
  return [off - m.actualBoundingBoxAscent, off + m.actualBoundingBoxDescent];
};

export const PRINT_GROUP = { id: 'prt', name: 'Хэвлэлийн бүтээгдэхүүн' };

// mm → px (жижиг зүйлд 300dpi, том хуудсанд 150dpi; урт тал ≈ 2480px-ээс хэтрэхгүй)
export const PRINT_SIZES = {
  bcard: { w: 1063, h: 591, label: 'Нэрийн хуудас 90×50', mm: [90, 50] },
  bcard_v: { w: 591, h: 1063, label: 'Нэрийн хуудас босоо 50×90', mm: [50, 90] },
  a6: { w: 1240, h: 1748, label: 'A6 (105×148)', mm: [105, 148] },
  a5: { w: 1748, h: 2480, label: 'A5 флаер (148×210)', mm: [148, 210] },
  dl: { w: 1169, h: 2480, label: 'DL (99×210)', mm: [99, 210] },
  a3: { w: 1754, h: 2480, label: 'A3 постер (297×420)', mm: [297, 420] },
  a4l: { w: 1754, h: 1240, label: 'A4 хэвтээ (297×210)', mm: [297, 210] },
  rollup: { w: 1020, h: 2400, label: 'Ролл-ап 85×200 см', mm: [850, 2000] },
  voucher: { w: 2480, h: 1169, label: 'Бэлгийн карт 210×99', mm: [210, 99] },
  sticker: { w: 709, h: 709, label: 'Наалт / шошго 60×60', mm: [60, 60] },
  sq55: { w: 650, h: 650, label: 'Дөрвөлжин карт 55×55', mm: [55, 55] },
  bookmark: { w: 591, h: 1772, label: 'Хавчуур 50×150', mm: [50, 150] },
  hanger: { w: 886, h: 2264, label: 'Хаалганы өлгүүр 90×230', mm: [90, 230] },
};
// олон улсын стандарт хэмжээнүүд (printstd.js) + бүлэг
for (const [k, g] of Object.entries(STD_GROUP_OF)) if (PRINT_SIZES[k]) PRINT_SIZES[k].grp = g;
Object.assign(PRINT_SIZES, STD_SIZES);
export const PRINT_SIZE_KEYS = Object.keys(PRINT_SIZES);

const SEC_FOOD = [
  [{ t: 'Үндсэн хоол', it: [['Үхрийн стейк', '32,000₮', 'Шарсан төмс, ногоотой'], ['Тахианы мах', '24,000₮', 'Цөцгийн соустай'], ['Гуляш', '18,000₮', 'Будаа эсвэл гоймонтой'], ['Загасны филе', '28,000₮', 'Нимбэгний соус']] },
    { t: 'Салат', it: [['Цезарь', '16,000₮', 'Тахиа, пармезан'], ['Грек салат', '14,000₮', 'Фета бяслаг, чидун'], ['Ногооны салат', '9,000₮']] },
    { t: 'Ундаа', it: [['Шинэ шахсан жүүс', '8,000₮'], ['Лимонад', '7,000₮'], ['Кофе / цай', '5,000₮']] }],
  [{ t: 'Кофе', it: [['Эспрессо', '5,500₮'], ['Американо', '6,500₮'], ['Капучино', '8,000₮'], ['Латте', '8,500₮'], ['Раф кофе', '9,500₮']] },
    { t: 'Цай ба бусад', it: [['Матча латте', '9,000₮'], ['Жимсний цай', '7,000₮'], ['Какао', '7,500₮']] },
    { t: 'Амттан', it: [['Чизкейк', '9,500₮'], ['Круассан', '6,000₮'], ['Шоколадан бялуу', '8,500₮']] }],
  [{ t: 'Монгол хоол', it: [['Бууз (6ш)', '9,000₮'], ['Хуушуур (3ш)', '9,000₮'], ['Цуйван', '12,000₮'], ['Банштай шөл', '10,000₮'], ['Хонины чанасан мах', '22,000₮']] },
    { t: 'Хачир', it: [['Хүнсний ногооны салат', '4,000₮'], ['Даршилсан ногоо', '3,000₮']] },
    { t: 'Ундаа', it: [['Сүүтэй цай', '2,000₮'], ['Айраг (1л)', '8,000₮']] }],
  [{ t: 'Пицца', it: [['Маргарита', '22,000₮', 'Томатын соус, моцарелла'], ['Пепперони', '26,000₮'], ['Хавайн', '25,000₮', 'Хиам, хан боргоцой'], ['4 бяслаг', '28,000₮']] },
    { t: 'Паста', it: [['Карбонара', '19,000₮'], ['Болоньезе', '18,000₮']] },
    { t: 'Ундаа', it: [['Кола / Спрайт', '3,500₮'], ['Шар айраг', '7,000₮']] }],
  [{ t: 'Өглөөний цай', it: [['Омлет', '12,000₮', 'Бяслаг, ногоотой'], ['Шарсан талх, авокадо', '14,000₮'], ['Блин, жимс', '11,000₮'], ['Овъёосны будаа', '8,000₮']] },
    { t: 'Ундаа', it: [['Американо', '6,000₮'], ['Жүүс', '7,500₮'], ['Смүүти', '9,000₮']] }],
  [{ t: 'Коктейль', it: [['Мохито', '18,000₮'], ['Маргарита', '20,000₮'], ['Апероль спритц', '22,000₮'], ['Лонг Айленд', '24,000₮']] },
    { t: 'Шар айраг', it: [['Цэвэр 0.5л', '8,000₮'], ['Импорт 0.33л', '12,000₮']] },
    { t: 'Зууш', it: [['Тахианы далавч', '16,000₮'], ['Шарсан төмс', '8,000₮'], ['Нача', '14,000₮']] }],
];
const SEC_SVC = [
  [{ t: 'Үс засалт', it: [['Эрэгтэй үс засалт', '15,000₮'], ['Эмэгтэй үс засалт', '25,000₮'], ['Хүүхдийн үс засалт', '10,000₮'], ['Үс угаах, хатаах', '12,000₮']] },
    { t: 'Будаг ба эмчилгээ', it: [['Үс будах', '60,000₮-с'], ['Мелирование', '90,000₮-с'], ['Кератин эмчилгээ', '120,000₮-с']] },
    { t: 'Хумс', it: [['Маникюр', '25,000₮'], ['Гель будаг', '35,000₮'], ['Педикюр', '40,000₮']] }],
  [{ t: 'Барбер', it: [['Classic засалт', '20,000₮'], ['Fade засалт', '25,000₮'], ['Сахал засах', '12,000₮'], ['Засалт + сахал', '32,000₮']] },
    { t: 'Нэмэлт', it: [['Толгойн массаж', '10,000₮'], ['Үс будах', '30,000₮']] }],
  [{ t: 'Машин угаалга', it: [['Гадна угаалга', '15,000₮'], ['Иж бүрэн угаалга', '35,000₮'], ['Хими цэвэрлэгээ', '120,000₮-с'], ['Мотор угаах', '25,000₮']] },
    { t: 'Нэмэлт үйлчилгээ', it: [['Лак өнгөлгөө', '80,000₮'], ['Дугуй хар болгох', '8,000₮'], ['Үнэр арилгах', '20,000₮']] }],
  [{ t: 'Массаж', it: [['Бүтэн биеийн (60 мин)', '70,000₮'], ['Нуруу, хүзүү (30 мин)', '40,000₮'], ['Хөлний (45 мин)', '45,000₮'], ['Халуун чулуу (90 мин)', '110,000₮']] },
    { t: 'Нүүр арчилгаа', it: [['Цэвэрлэгээ', '50,000₮'], ['Чийгшүүлэх маск', '35,000₮']] }],
  [{ t: 'Хэвлэл', it: [['Нэрийн хуудас (100ш)', '35,000₮'], ['Флаер A5 (500ш)', '180,000₮'], ['Баннер (1м²)', '25,000₮'], ['Ширээний туг', '45,000₮']] },
    { t: 'Дизайн', it: [['Лого дизайн', '250,000₮-с'], ['Постер дизайн', '60,000₮'], ['Брэндбүүк', '900,000₮-с']] }],
  [{ t: 'Шүдний эмчилгээ', it: [['Үзлэг, зөвлөгөө', 'Үнэгүй'], ['Шүд цайруулах', '350,000₮'], ['Шүдний чулуу авах', '60,000₮'], ['Ломбо', '80,000₮-с']] },
    { t: 'Гажиг засал', it: [['Брекет', '2,500,000₮-с'], ['Тунгалаг хэлбэржүүлэгч', '4,800,000₮-с']] }],
  [{ t: 'Гишүүнчлэл', it: [['1 сар', '120,000₮'], ['3 сар', '300,000₮'], ['12 сар', '990,000₮'], ['Нэг удаа', '15,000₮']] },
    { t: 'Хувийн дасгалжуулагч', it: [['8 хичээл', '320,000₮'], ['12 хичээл', '450,000₮']] }],
  [{ t: 'Хими цэвэрлэгээ', it: [['Цамц', '8,000₮'], ['Костюм', '25,000₮'], ['Пальто', '30,000₮'], ['Хөнжил', '35,000₮']] },
    { t: 'Угаалга', it: [['1 кг хувцас', '6,000₮'], ['Хивс (1м²)', '9,000₮']] }],
];

const BC = [
  { nm: 'Б. Болд', ti: 'Гүйцэтгэх захирал' }, { nm: 'Д. Сараа', ti: 'Борлуулалтын менежер' }, { nm: 'Г. Тэмүүлэн', ti: 'Ахлах дизайнер' },
  { nm: 'Э. Номин', ti: 'Маркетингийн менежер' }, { nm: 'Ц. Ганбаатар', ti: 'Ерөнхий инженер' }, { nm: 'О. Анударь', ti: 'Хуульч, өмгөөлөгч' },
  { nm: 'Н. Мөнхзул', ti: 'Шүдний эмч' }, { nm: 'Т. Билгүүн', ti: 'Үйлчилгээний зөвлөх' }, { nm: 'С. Энхжин', ti: 'Үсчин, стилист' }, { nm: 'Ж. Баяр', ti: 'Үл хөдлөхийн зуучлагч' },
];

export const PRINT_CATS = [
  { id: 'bcard', g: 'prt', name: 'Нэрийн хуудас', tags: ['print'], size: 'bcard', sizes: ['bcard', 'bcard_v', 'sq55'], shapes: ['rect', 'round', 'leaf', 'rect', 'round'], layouts: ['bcClassic', 'bcCenter', 'bcSplit', 'bcBand', 'bcCorner', 'bcMinimal', 'bcPhoto', 'bcBack'], pair: { bcBack: 'bcClassic', '*': 'bcBack' }, pairFirst: ['bcClassic'], copy: BC },
  { id: 'menu', g: 'prt', name: 'Хоолны меню', tags: ['print'], size: 'a4', sizes: ['a4', 'a3', 'a5', 'dl', 'a4l'], shapes: ['rect', 'round', 'arch', 'rect'], layouts: ['mnClassic', 'mnPhoto', 'mnBoard', 'mnSide'], pal: ['cream', 'coffee', 'forest', 'mono', 'gold', 'tomato', 'olive'], copy: [
    { k: 'Тавтай морил', h: 'Манай меню', s: 'Өдөр бүр шинэ, амттай', sec: SEC_FOOD[0], c: 'Захиалга, хүргэлт' },
    { k: 'Coffee & more', h: 'Кофе шоп', s: 'Шинэ шарсан үр, гар аргаар', sec: SEC_FOOD[1], c: 'Wi-Fi үнэгүй' },
    { k: 'Уламжлалт амт', h: 'Монгол хоол', s: 'Гэрийн амттай, халуун хоол', sec: SEC_FOOD[2], c: 'Хүргэлттэй' },
    { k: 'Italian kitchen', h: 'Пицца & Паста', s: 'Чулуун зууханд жигнэсэн', sec: SEC_FOOD[3], c: '30 минутад хүргэнэ' },
    { k: '08:00 – 11:00', h: 'Өглөөний цай', s: 'Өдрөө эрч хүчтэй эхлүүл', sec: SEC_FOOD[4], c: 'Өдөр бүр' },
    { k: 'Bar menu', h: 'Коктейль бар', s: 'Баасан, бямба гарагт амьд хөгжим', sec: SEC_FOOD[5], c: '18+ насны хүмүүст' },
  ] },
  { id: 'menusvc', g: 'prt', name: 'Үйлчилгээний үнийн меню', tags: ['print'], size: 'a4', sizes: ['a4', 'a3', 'a5', 'dl', 'a4l'], shapes: ['rect', 'round', 'arch', 'scallop'], layouts: ['mnClassic', 'mnPhoto', 'mnBoard', 'mnSide'], pal: ['blush', 'mono', 'navy', 'rose', 'slate', 'mint', 'lavender'], copy: [
    { k: 'Гоо сайхны салон', h: 'Үйлчилгээний үнэ', s: 'Мэргэжлийн мастерууд', sec: SEC_SVC[0], c: 'Цаг захиалга' },
    { k: 'Barber shop', h: 'Эрэгтэй засалт', s: 'Сонгодог ба орчин үеийн', sec: SEC_SVC[1], c: 'Урьдчилан цаг аваарай' },
    { k: 'Car wash', h: 'Авто угаалга', s: '30 минутад гялалзуулна', sec: SEC_SVC[2], c: 'Өдөр бүр 09–21 цаг' },
    { k: 'Spa & massage', h: 'Массаж, спа', s: 'Бие сэтгэлээ амраа', sec: SEC_SVC[3], c: 'Бэлгийн карттай' },
    { k: 'Хэвлэл, дизайн', h: 'Үнийн жагсаалт', s: 'Чанартай, түргэн гүйцэтгэл', sec: SEC_SVC[4], c: 'Үнэгүй зөвлөгөө' },
    { k: 'Шүдний эмнэлэг', h: 'Эмчилгээний үнэ', s: 'Өвдөлтгүй, орчин үеийн тоног төхөөрөмж', sec: SEC_SVC[5], c: 'Цаг захиалах' },
    { k: 'Fitness club', h: 'Гишүүнчлэлийн үнэ', s: 'Эрүүл амьдралаа өнөөдөр эхлүүл', sec: SEC_SVC[6], c: 'Анхны хичээл үнэгүй' },
    { k: 'Хими цэвэрлэгээ', h: 'Үйлчилгээний тариф', s: '24 цагт бэлэн болно', sec: SEC_SVC[7], c: 'Хүргэлттэй' },
  ] },
  { id: 'flyer', g: 'prt', name: 'Флаер · Тараах материал', tags: ['print', 'list', 'product'], size: 'a5', sizes: ['a5', 'a6', 'dl', 'a4'], shapes: ['rect', 'round', 'arch', 'rect'], copy: [
    { k: 'Шинэ салбар нээгдлээ', h: 'Нээлтийн хямдрал', s: 'Эхний 7 хоногт бүх үйлчилгээ 30% хямд', c: 'Хаяг: төв салбар', n: '-30%' },
    { k: 'Бидний үйлчилгээ', h: 'Таны бизнест мэргэжлийн шийдэл', s: 'Зөвлөгөөнөөс гүйцэтгэл хүртэл', c: 'Холбогдох', l: ['Үнэгүй зөвлөгөө', 'Түргэн гүйцэтгэл', 'Чанарын баталгаа'] },
    { k: 'Элсэлт эхэллээ', h: 'Сургалтад бүртгүүлээрэй', s: 'Туршлагатай багш, жижиг анги', c: 'Бүртгүүлэх', l: ['Англи хэл', 'Програмчлал', 'Дизайн'] },
    { k: 'Хүргэлт үнэгүй', h: 'Захиалаад гэртээ хүлээж ав', s: '50,000₮-с дээш захиалгад', c: 'Яг одоо захиалах' },
    { k: 'Онцгой санал', h: '1+1 урамшуулал', s: 'Нэгийг аваад хоёр дахийг нь бэлгээр', c: 'Зөвхөн энэ сард', n: '1+1' },
  ] },
  { id: 'brochure', g: 'prt', name: 'Брошур (3 нугалаа)', tags: ['print'], size: 'a4l', sizes: ['a4l'], layouts: ['trOutside', 'trInside'], pair: { trOutside: 'trInside', trInside: 'trOutside' }, pairFirst: ['trOutside'], copy: [
    { k: 'Компанийн танилцуулга', h: 'Итгэлтэй түнш', s: '10 жилийн туршлага, 500+ харилцагч', ab: 'Бид харилцагчийнхаа бизнесийг өсгөх бүтээлч, найдвартай шийдлийг санал болгодог. Мэргэжлийн баг, ил тод үнэ, цагтаа гүйцэтгэл — бидний амлалт.', l: ['Зөвлөгөө', 'Гүйцэтгэл', 'Хүргэлт'], pl: ['Таны хэрэгцээг судалж, хамгийн оновчтой шийдлийг санал болгоно.', 'Мэргэжлийн баг стандартын дагуу чанартай гүйцэтгэнэ.', 'Хот дотор болон орон нутагт цагтаа хүргэнэ.'], c: 'Бидэнтэй холбогдоорой' },
    { k: 'Сургалтын төв', h: 'Ирээдүйгээ өнөөдөр бүтээ', s: 'Олон улсын хөтөлбөр, туршлагатай багш', ab: 'Манай сургалтын төв 2014 оноос хойш 5000 гаруй суралцагч бэлтгэсэн. Жижиг анги, практик хичээл, гэрчилгээтэй.', l: ['Хэлний сургалт', 'IT сургалт', 'Бизнес сургалт'], pl: ['Англи, Солонгос, Япон хэл — анхан шатнаас ахисан түвшин.', 'Програмчлал, дизайн, өгөгдлийн шинжилгээ.', 'Менежмент, санхүү, маркетингийн богино курс.'], c: 'Элсэлт үргэлжилж байна' },
    { k: 'Эрүүл мэндийн төв', h: 'Таны эрүүл мэнд бидний анхаарал', s: 'Орчин үеийн оношилгоо, мэргэжлийн эмч нар', ab: 'Бид гэр бүлийн бүх гишүүнд зориулсан урьдчилан сэргийлэх үзлэг, оношилгоо, эмчилгээг нэг дор үзүүлдэг.', l: ['Оношилгоо', 'Эмчилгээ', 'Сэргээн засах'], pl: ['Хэт авиан, лаборатори, зүрхний бичлэг.', 'Дотор, хүүхэд, эмэгтэйчүүдийн эмч.', 'Физик эмчилгээ, массаж, дасгал.'], c: 'Цаг захиалах' },
    { k: 'Аялал жуулчлал', h: 'Монголыг нээ', s: 'Говь, Хөвсгөл, Алтай — бүх чиглэлд', ab: 'Бид 2010 оноос хойш дотоодын болон гадаадын жуулчдад мартагдашгүй аялал зохион байгуулж байна.', l: ['Говийн аялал', 'Хөвсгөлийн аялал', 'Морин аялал'], pl: ['Хонгорын элс, Баянзаг — 7 хоног.', 'Цэнгэг нуурын эрэгт амралт — 5 хоног.', 'Тал нутгаар морьтой аялах — 3–10 хоног.'], c: 'Аялалаа захиалаарай' },
  ] },
  { id: 'guide', g: 'prt', name: 'Гарын авлага · Каталог', tags: ['print'], size: 'a5', sizes: ['a5', 'a4', 'a6'], shapes: ['rect', 'round'], layouts: ['gdCover', 'gdSteps'], pair: { gdCover: 'gdSteps', gdSteps: 'gdCover' }, pairFirst: ['gdCover'], copy: [
    { k: 'Хэрэглэгчийн гарын авлага', h: 'Ашиглах заавар', s: 'Бүтээгдэхүүнээ зөв ашиглах 5 алхам', st: [['Задлах', 'Хайрцгийг болгоомжтой нээж, бүрэн бүтэн эсэхийг шалгана.'], ['Угсрах', 'Зааврын дагуу эд ангиудыг дарааллаар нь угсарна.'], ['Асаах', 'Цахилгаанд залгаад товчийг 3 секунд дарна.'], ['Тохируулах', 'Өөрийн хэрэгцээнд тохируулан горимоо сонгоно.'], ['Арчилгаа', 'Сард нэг удаа хуурай даавуугаар цэвэрлэнэ.']] },
    { k: 'Ажилтны гарын авлага', h: 'Тавтай морил!', s: 'Манай багт нэгдсэн танд хэрэгтэй бүхэн', st: [['Бидний үнэт зүйл', 'Харилцагч төвтэй, шударга, багаар ажиллах.'], ['Ажлын цаг', 'Даваа–Баасан 09:00–18:00, цайны цаг 13:00–14:00.'], ['Хувцаслалт', 'Албан ба хагас албан ёсны хувцаслалт.'], ['Чөлөө, амралт', 'Жилийн ээлжийн амралт 15 хоногоос эхэлнэ.'], ['Холбоо барих', 'Хүний нөөцийн алба — дотуур утас 101.']] },
    { k: 'Бүтээгдэхүүний каталог', h: 'Шинэ цуглуулга', s: '2026 оны бүтээгдэхүүний жагсаалт', st: [['Стандарт цуврал', 'Өдөр тутмын хэрэглээнд зориулсан, хямд үнэ.'], ['Премиум цуврал', 'Дээд зэргийн материал, 3 жилийн баталгаа.'], ['Бизнес цуврал', 'Байгууллагад зориулсан бөөний үнэ.'], ['Захиалгаар', 'Таны лого, хэмжээгээр тусгайлан үйлдвэрлэнэ.']] },
    { k: 'Аюулгүй ажиллагаа', h: 'Аюулгүй байдлын дүрэм', s: 'Ажлын байранд заавал мөрдөх', st: [['Хамгаалах хэрэгсэл', 'Дуулга, бээлий, хамгаалах шил заавал өмсөнө.'], ['Гал унтраагуур', 'Байршлыг мэдэж, хэрэглэх заавартай танилцана.'], ['Ослын үед', 'Ахлагчдаа нэн даруй мэдэгдэж, 103-т залгана.'], ['Цэвэр цэмцгэр', 'Ажлын байраа өдөр бүр цэгцэлнэ.']] },
  ] },
  { id: 'poster', g: 'prt', name: 'Зурагт хуудас A3/A2', tags: ['print', 'event', 'product'], size: 'a3', sizes: ['a3', 'a4', 'a5'], copy: [
    { k: 'Урилга', h: 'Үзэсгэлэн худалдаа', s: 'Үйлдвэрлэгчдийн 100 гаруй лангуу', c: 'Орох хаалга үнэгүй', d: ['14', '11-р сар'] },
    { k: 'Анхаар', h: 'Ажлын байрны зар', s: 'Бид багтаа шинэ гишүүн хайж байна', c: 'CV илгээх', l: ['Борлуулагч', 'Нягтлан', 'Жолооч'] },
    { k: 'Их хямдрал', h: 'Улирлын хямдрал', s: 'Бүх бараа бүтээгдэхүүнд', c: 'Яг одоо ирээрэй', n: '-50%' },
    { k: 'Тоглолт', h: 'Амьд хөгжмийн үдэш', s: 'Тасалбар хязгаартай', c: 'Тасалбар авах', d: ['20', '12-р сар'] },
  ] },
  { id: 'rollup', g: 'prt', name: 'Ролл-ап баннер', tags: ['print'], size: 'rollup', sizes: ['rollup'], layouts: ['rlTall', 'rlPhoto'], copy: [
    { k: 'Мэргэжлийн үйлчилгээ', h: 'Таны итгэлт түнш', s: '10 жилийн туршлага', l: ['Зөвлөгөө', 'Гүйцэтгэл', 'Хүргэлт', 'Баталгаа'], c: 'Холбогдох' },
    { k: 'Шинэ', h: 'Шинэ бүтээгдэхүүн танилцуулга', s: 'Үзэсгэлэнгийн онцгой үнэ', l: ['Өндөр чанар', 'Хямд үнэ', 'Баталгаат хугацаа'], c: 'Туршиж үзэх' },
    { k: 'Элсэлт', h: 'Сургалтад урьж байна', s: 'Хаврын элсэлт үргэлжилж байна', l: ['Хэлний сургалт', 'IT сургалт', 'Бизнес сургалт'], c: 'Бүртгүүлэх' },
  ] },
  { id: 'voucher', g: 'prt', name: 'Бэлгийн карт · Купон', tags: ['print'], size: 'voucher', sizes: ['voucher', 'dl'], shapes: ['ticket', 'rect', 'round', 'ticket'], layouts: ['vcGift', 'vcCoupon'], copy: [
    { k: 'Бэлгийн карт', h: 'Танд зориулсан бэлэг', s: 'Бүх үйлчилгээнд хүчинтэй', n: '100,000₮', code: 'GIFT-2026-0001' },
    { k: 'Хөнгөлөлтийн купон', h: 'Дараагийн худалдан авалтад', s: 'Хүчинтэй хугацаа: 2026.12.31', n: '-20%', code: 'SALE20' },
    { k: 'Gift voucher', h: 'Спа бэлгийн эрх', s: '60 минутын массаж', n: '1 удаа', code: 'SPA-0425' },
    { k: 'Урамшуулал', h: 'Үнэгүй кофе', s: '5 дахь кофе манайхаас', n: 'FREE', code: 'COFFEE5' },
  ] },
  { id: 'cert', g: 'prt', name: 'Өргөмжлөл · Сертификат', tags: ['print'], size: 'a4l', sizes: ['a4l', 'a4'], shapes: ['rect', 'rect', 'scallop'], layouts: ['ctClassic', 'ctModern'], pal: ['gold', 'navy', 'cream', 'flag', 'mono', 'forest'], copy: [
    { k: 'Өргөмжлөл', h: 'Б. Болд', s: 'Байгууллагын үйл ажиллагаанд идэвх зүтгэл гаргаж, онцгой амжилт үзүүлсэн тул энэхүү өргөмжлөлөөр шагнаж байна.', a: 'Гүйцэтгэх захирал' },
    { k: 'Сертификат', h: 'Д. Сараа', s: '"Дижитал маркетинг" 40 цагийн сургалтыг амжилттай дүүргэсэн болохыг гэрчилнэ.', a: 'Сургалтын менежер' },
    { k: 'Талархал', h: 'Хамтран ажиллагч танд', s: 'Бидэнтэй хамтран ажиллаж, үнэтэй хувь нэмэр оруулсанд чин сэтгэлийн талархал илэрхийлье.', a: 'Удирдлага' },
    { k: 'Батламж', h: 'Г. Тэмүүлэн', s: 'Оны шилдэг ажилтнаар шалгарсныг батламжилж байна.', a: 'Хүний нөөцийн алба' },
  ] },
  { id: 'invite', g: 'prt', name: 'Урилга · Карт', tags: ['print', 'event'], size: 'a6', sizes: ['a6', 'a5', 'dl'], shapes: ['arch', 'round', 'scallop', 'rect'], copy: [
    { k: 'Урилга', h: 'Хуримын ёслол', s: 'Бидний аз жаргалт өдрийг хамтдаа тэмдэглэе', c: 'Сэлэнгэ ордон · 17:00', d: ['18', '7-р сар'] },
    { k: 'Та бүхнийг урьж байна', h: 'Нээлтийн ёслол', s: 'Шинэ салбарын нээлтэд хүрэлцэн ирнэ үү', c: 'Бүртгүүлэх', d: ['25', '10-р сар'] },
    { k: 'Төрсөн өдөр', h: 'Миний 5 насны баяр', s: 'Хамтдаа хөгжилдөцгөөе!', c: 'Kids Land · 12:00', d: ['03', '9-р сар'] },
    { k: 'Байгууллагын', h: 'Шинэ жилийн үдэшлэг', s: 'Хамт олондоо баярын мэнд хүргэе', c: 'Шангри-Ла · 19:00', d: ['27', '12-р сар'] },
  ] },
  { id: 'sticker', g: 'prt', name: 'Наалт · Шошго', tags: ['print'], size: 'sticker', sizes: ['sticker', 'sq55'], shapes: ['ellipse', 'scallop', 'round', 'ellipse'], layouts: ['stRound', 'stBadge'], copy: [
    { k: 'Гар хийц', h: 'Байгалийн цэвэр', n: '100%' }, { k: 'Шинэ', h: 'Шинэ амт', n: 'NEW' }, { k: 'Чанарын баталгаа', h: 'Монголд үйлдвэрлэв', n: 'MN' },
    { k: 'Онцгой', h: 'Хямдрал', n: '-30%' }, { k: 'Баярлалаа', h: 'Худалдан авсанд баярлалаа', n: '♥' },
  ] },
  { id: 'bookmark', g: 'prt', name: 'Хавчуур', tags: ['print'], size: 'bookmark', sizes: ['bookmark', 'dl'], shapes: ['round', 'arch', 'tag', 'rect'], layouts: ['bmClassic', 'bmPhoto', 'bmNote'], copy: [
    { k: 'Унших дуртай', h: 'Ном бол мэдлэгийн далай', s: 'Өдөр бүр 20 хуудас', c: 'Номын сан' },
    { k: 'Урам', h: 'Мөрөөдлөө бүтээ', s: 'Өнөөдөр эхэл', c: 'Амжилт хүсье' },
    { k: 'Бэлэг', h: 'Танд баярлалаа', s: 'Бидэнтэй хамт байгаад', c: 'Дахин ирээрэй' },
  ] },
  { id: 'hanger', g: 'prt', name: 'Хаалганы өлгүүр', tags: ['print'], size: 'hanger', sizes: ['hanger'], shapes: ['hanger'], copy: [
    { k: 'Зочид буудал', h: 'Битгий саад болоорой', s: 'Please do not disturb', c: 'Баярлалаа' },
    { k: 'Үйлчилгээ', h: 'Өрөөг цэвэрлэнэ үү', s: 'Please clean the room', c: 'Баярлалаа' },
    { k: 'Хүргэлт', h: 'Хоол захиалах', s: 'Өрөөнөөсөө 101 руу залгаарай', c: '24/7 үйлчилнэ', l: ['Өглөөний цай', 'Үдийн хоол', 'Оройн хоол'] },
  ] },
  { id: 'hangtag', g: 'prt', name: 'Хувцасны шошго · Бэлгийн хаяг', tags: ['print'], size: 'bcard_v', sizes: ['bcard_v', 'bookmark'], shapes: ['tag'], layouts: ['htClassic', 'htBrand'], copy: [
    { k: 'Гар хийц', h: 'Монголд үйлдвэрлэв', s: '100% ноолуур', c: 'Хэмжээ: M', n: 'MN' },
    { k: 'Бэлэг', h: 'Танд зориулав', s: 'Хайраар', c: 'Баяр хүргэе', n: '♥' },
    { k: 'Шинэ цуглуулга', h: 'Намар 2026', s: 'Байгалийн материал', c: 'Үнэ: 89,000₮', n: 'NEW' },
  ] },
];

// gen.js-ээс туслах функцуудыг авч загварчлалуудыг буцаана
// ангилал бүрт тохирох стандарт хэмжээнүүд
const EXTRA_SIZES = {
  bcard: ['bc_us', 'bc_eu', 'bc_eu_v', 'bc_slim', 'bc_slim_v', 'bc_us_v', 'bc_sq', 'bc_9055', 'bc_9055_v', 'bc_cc', 'bc_cc_v', 'sq65', 'bc_fold', 'bc_circle', 'bc_leaf', 'cr80', 'cr80_v'], menu: ['mn_letter', 'mn_legal', 'mn_tab'], menusvc: ['mn_letter', 'mn_legal'],
  flyer: ['fl_letter', 'fl_half', 'pc_4x6', 'pc_5x7', 'rack'], brochure: ['br_let_tri', 'br_a4_tri', 'br_leg_tri'], guide: ['fl_half', 'fl_letter'],
  poster: ['ps_11x17', 'ps_18x24', 'ps_24x36', 'a2'], rollup: ['ru_80', 'ru_100', 'ru_120', 'bn_xstand', 'xb_80', 'bn_retract'], voucher: ['gift_cert'],
  cert: ['lh_letter'], invite: ['inv_5x7', 'inv_4x6', 'inv_sq'], sticker: ['st_c2', 'st_c3', 'st_scallop'],
  bookmark: ['bm_2x6'], hanger: ['dh_small', 'dh_large'], hangtag: ['tag_2x35'],
};
for (const c of PRINT_CATS) if (EXTRA_SIZES[c.id] && c.sizes) c.sizes = [...new Set([...c.sizes, ...EXTRA_SIZES[c.id].filter((k) => PRINT_SIZES[k])])];

export function printLayouts({ stack, G, P2, alpha, on, solid }) {
  const info = (g) => ({ phone: g.ctx.phone || '+976 9911 2233', web: g.ctx.web || 'www.company.mn', email: g.ctx.email || 'info@company.mn', addr: g.ctx.address || 'Улаанбаатар хот, Сүхбаатар дүүрэг', name: g.ctx.brandName || 'Компанийн нэр', slogan: g.ctx.slogan || '' });
  const T = (b, g, o) => b.text({ family: g.F.b, weight: 500, ...o });
  // мөрүүд (жижиг өргөлтийн цэгтэй): list — 'текст' эсвэл ['текст', 'давхаргын нэр']
  // Утас/Имэйл/Вэб/Хаяг нэртэй мөрөнд минимал шугаман икон (o.icon === false бол икон-гүй, хуучин цэгтэй).
  // { segs: [[текст, нэр], …] } — нэг мөрөнд хэд хэдэн хэсэг (икон бүртэй), багтахгүй бол "·"-ээр нийлүүлнэ.
  const lumC = (a, c) => { const x = lum0(a), y = lum0(c); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const icoCol = (g, o) => {
    const P = g.P;
    if (o.icc) return o.icc;
    if (o.color && o.color !== P.ink && o.color !== P.mute) return o.color; // өнгөт дэвсгэр дээр бичгийн өнгөөр
    const a = /^#[0-9a-f]{6}$/i.test(String(o.dotc || P.a1).slice(0, 7)) ? String(o.dotc || P.a1).slice(0, 7) : null, bg = solid(String(o.bg || P.bg), '#FFFFFF').slice(0, 7);
    return a && lumC(a, bg) >= 2.2 ? a : o.color || P.ink;
  };
  const icoL = (b, id, x, y, s, c) => ({ ...b.rect(x, y, s, s, c, { name: 'Икон' }), type: 'icon', icon: id, bgFill: 'none' });
  const icoGeo = (b, g, o, s) => { const [c0, c1] = capY(T(b, g, { text: 'H', x: 0, y: 0, w: 1e4, size: s, weight: o.weight || 500 })); const is = (c1 - c0) * 1.42; return { is, cy: (c0 + c1) / 2, di: is + s * 0.42, sep: s * 1.15 }; };
  const segW = (b, g, segs, s, o, ge = icoGeo(b, g, o, s)) => { const ps = segs.filter((z) => z[0]).map(([t, nm]) => { const tl = T(b, g, { text: t, x: 0, y: 0, w: 1e5, size: s, weight: o.weight || 500, color: o.color || g.P.ink, name: nm }); return { tl, id: o.icon !== false && ICO[nm], tw: textW(tl) }; }); return { ps, w: ps.reduce((a, p) => a + p.tw + (p.id ? ge.di : 0), 0) + ge.sep * Math.max(0, ps.length - 1) }; };
  const lines = (b, g, list, x, y, w, o = {}) => {
    const out = []; let yy = y; const s = o.size || 26, d = o.dot ? s * 0.95 : 0, gp = o.gap ?? s * 0.42, al = o.align || 'left';
    const useI = o.icon !== false, ge = useI ? icoGeo(b, g, o, s) : null, ic = useI ? icoCol(g, o) : null;
    const mkT = (t, nm, xx, ww, a) => T(b, g, { text: t, x: xx, y: yy, w: ww, size: s, weight: o.weight || 500, color: o.color || g.P.ink, align: a, name: nm });
    for (const it of list) {
      if (it && it.segs) { // нэг мөрөнд хэд хэдэн хэсэг
        const r = segW(b, g, it.segs, s, o, ge || icoGeo(b, g, o, s));
        if (!r.ps.length) continue;
        if (!useI || r.w > w) { const tl = mkT(r.ps.map((p) => p.tl.text).join('  ·  '), 'Холбоо барих', x, w, al); out.push(tl); yy += tl._h + gp; continue; }
        let xx = al === 'center' ? x + (w - r.w) / 2 : al === 'right' ? x + w - r.w : x, hh = 0;
        for (const p of r.ps) {
          if (p.id) { out.push(icoL(b, p.id, xx, yy + ge.cy - ge.is / 2, ge.is, ic)); xx += ge.di; }
          Object.assign(p.tl, { x: xx, y: yy, w: p.tw + s * 0.1 }); out.push(p.tl); hh = Math.max(hh, p.tl._h); xx += p.tw + ge.sep;
        }
        yy += hh + gp; continue;
      }
      const [t, nm] = Array.isArray(it) ? it : [it, o.name || 'Холбоо барих'];
      if (!t) continue;
      const id = useI && ICO[nm];
      if (id) {
        const tl = mkT(t, nm, x + ge.di, w - ge.di, 'left');
        if (al !== 'left') {
          const tw = textW(tl), multi = tl._h > s * 1.7, x0 = al === 'center' ? x + (w - ge.di - tw) / 2 : x + w - ge.di - tw;
          tl.x = x0 + ge.di;
          if (multi) Object.assign(tl, { w: tw + 1, align: 'center' }); else tl.w = x + w - tl.x;
        }
        out.push(icoL(b, id, tl.x - ge.di, yy + ge.cy - ge.is / 2, ge.is, ic), tl); yy += tl._h + gp;
        continue;
      }
      const tl = mkT(t, nm, al === 'left' ? x + d : x, w - d, al);
      if (d && al === 'left') out.push(b.ell(x, yy + s * 0.36, s * 0.34, s * 0.34, o.dotc || g.P.a1, { name: 'Тэмдэг' }));
      out.push(tl); yy += tl._h + gp;
    }
    return { layers: out, h: Math.max(0, yy - y - gp) };
  };
  const vfit = (b, ls, top, bot) => b.fitIn(ls, top, bot);
  const ink = (g, bg) => (lum0(bg) > 0.42 ? '#151515' : '#FFFFFF');
  // өнгийг цайруулна (бараан дэвсгэр дээр палитрын өнгө уншигдахуйц байхад)
  const mixW = (hex, k) => { const m = String(hex).match(/#([0-9a-f]{6})/i); if (!m) return hex; const v = parseInt(m[1], 16), f = (x) => Math.round(x + (255 - x) * k).toString(16).padStart(2, '0'); return `#${f((v >> 16) & 255)}${f((v >> 8) & 255)}${f(v & 255)}`; };
  const lum0 = (c) => { const m = String(c).match(/#([0-9a-f]{6})/i); if (!m) return 0.3; const n = parseInt(m[1], 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
  const nameT = (b, g, x, y, w, o = {}) => b.fit({ text: g.C.nm, x, y, w, family: g.F.h, weight: g.F.hw, upper: false, ls: 0, lh: 1.05, color: o.color || g.P.ink, align: o.align || 'left', name: 'Нэр' }, o.size || 62, o.min || 30, 1);
  const titleT = (b, g, x, y, w, o = {}) => T(b, g, { text: g.C.ti, x, y, w, size: o.size || 28, weight: 600, upper: true, ls: 0.06, color: o.color || g.P.a1, align: o.align || 'left', name: 'Албан тушаал' });
  const contacts = (g) => { const i = info(g); return [[i.phone, 'Утас'], [i.email, 'Имэйл'], [i.web, 'Вэб'], [i.addr, 'Хаяг']]; };
  const hl = (g) => Math.max(2, g.mm(0.25)); // нарийн шугамын зузаан
  // QR код: вэб (эсвэл утас) руу
  const qrVal = (g) => { const w = g.ctx.web, p = g.ctx.phone; return w ? (/^https?:\/\//i.test(w) ? w : `https://${w}`) : p ? `tel:${p.replace(/[^\d+]/g, '')}` : 'https://www.company.mn'; };
  const qrAt = (g, x, y, s) => codeLayer('qr', qrVal(g), x, y, s, s, { fill: '#000000', bg: '#FFFFFF', name: 'QR код' });
  // гарын үсгийн мөр + тайлбар
  const sigSpot = (b, g, x, y, w, o = {}) => {
    const c = o.color || g.P.mute, t = T(b, g, { text: o.label || 'Гарын үсэг', x, y: y + g.mm(1.2), w, size: o.size || g.pt(7.5), color: c, align: 'center', name: 'Гарын үсэг' });
    return { layers: [b.rect(x, y, w, hl(g), alpha(solid(c, '#555555'), 0.75), { name: 'Гарын үсгийн мөр' }), t], h: g.mm(1.2) + t._h };
  };
  // тамганы байр (Т.Т.) — нимгэн дугуй
  const sealSpot = (b, g, cx, cy, d, o = {}) => {
    const c = solid(o.color || g.P.mute, '#888888'), t = T(b, g, { text: o.label || 'Т.Т.', x: cx - d / 2, y: 0, w: d, size: o.size || g.pt(8), weight: 700, color: alpha(c, 0.75), align: 'center', name: 'Тамганы байр' });
    t.y = cy - t._h / 2;
    return [b.ell(cx - d / 2, cy - d / 2, d, d, 'transparent', { stroke: alpha(c, 0.5), strokeW: Math.max(2, g.mm(0.3)), name: 'Тамганы байр' }), t];
  };
  const L = {};

  // ---- нэрийн хуудас ----
  // m — тайрах шугамаас (аюулгүй бүс + 1.6 мм); үсгийн хэмжээ pt-ээр (холбоо барих ≥ 7.5pt)
  const bcM = (g) => g.safe + g.mm(1.6);
  const hz = (g) => g.W >= g.H * 1.25;
  const KS = [1, 0.93, 0.86, 0.8, 0.74, 0.68];
  // утас · имэйл · вэб-ийг өргөнд багтаан мөр болгон нийлүүлнэ
  const pack = (b, g, items, w, s, o = {}) => {
    const rows = []; let cur = [], ico = o.icon !== false;
    const one = (arr) => (ico ? segW(b, g, arr, s, o).w <= w : T(b, g, { text: arr.map((x) => x[0]).join('  ·  '), x: 0, y: 0, w, size: s })._h < s * 1.6);
    for (const it of items.filter((x) => x[0])) { if (cur.length && !one([...cur, it])) { rows.push(cur); cur = [it]; } else cur.push(it); }
    if (cur.length) rows.push(cur);
    return rows.map((r) => (r.length === 1 ? r[0] : ico ? { segs: r } : [r.map((x) => x[0]).join('  ·  '), 'Холбоо барих']));
  };
  // лого?, нэр, албан тушаал, холбоо барих — [top, bot]-д багтаана: эхлээд жижигрүүлж, дараа нь логог, эцэст нь хаягийг хасна
  const bcBlock = (g, b, x, w, top, bot, o = {}) => {
    const al = o.align || 'left', cx = al === 'center' ? x + w / 2 : al === 'right' ? x + w : x, all = contacts(g);
    const tries = [[!!o.logo, all], ...(o.logo ? [[false, all]] : []), [!!o.logo, all.slice(0, 3)], [false, all.slice(0, 3)]];
    let st;
    out: for (const [lgOn, list] of tries) for (const k of KS) {
      const cs = Math.max(g.pt(7.5), g.pt(o.cs || 8.5) * k), items = [];
      if (lgOn) items.push(P2(b.logo(cx, 0, Math.min(w, o.logoW || w * 0.7), !!o.onDark, { align: al, maxH: Math.max(g.mm(4), (o.logoH || g.mm(8)) * k) }), g.mm(2.6) * k));
      if (!o.noName) {
        items.push(G(nameT(b, g, x, 0, w, { align: al, size: g.pt(o.ns || 15) * k, min: g.pt(9.5), color: o.ink }), g.mm(0.8)));
        items.push(G(titleT(b, g, x, 0, w, { align: al, size: Math.max(g.pt(7.5), g.pt(8.5) * k), color: o.tc }), o.noC ? 0 : g.mm(o.gap ?? 2.8) * k));
      }
      if (!o.noC) {
        if (o.rule) items.push(G(b.rect(al === 'center' ? cx - g.mm(5) : x, 0, g.mm(10), hl(g), o.rule, { name: 'Зураас' }), g.mm(2.2) * k));
        const cl = o.pack ? [...pack(b, g, list.slice(0, 3), w, cs), ...list.slice(3)] : list;
        items.push(P2(lines(b, g, cl, x, 0, w, { align: al, size: cs, dot: o.dot && al === 'left', dotc: o.dotc, color: o.cc || g.P.ink, gap: cs * 0.34 }), 0));
      }
      st = stack(items, top);
      if (st.end <= bot + 0.5) break out;
    }
    if (o.va === 'bottom') b.shift(st.layers, 0, bot - st.end); else if (o.va !== 'top') vfit(b, st.layers, top, bot);
    return st;
  };
  // дөрвөлжин ба босоо хувилбар (бүх загварт нийтлэг, хэв маягаар ялгаатай)
  const bcVert = (g, b, style) => {
    const { W, H, P } = g, sq = H < W * 1.25, L0 = [];
    let m = bcM(g), top = m, bot = H - m, al = 'center', logo = true, o = {};
    if (style === 'band' || style === 'photo') {
      const lgH = Math.min(g.mm(sq ? 7 : 9), H * 0.12), bh = Math.max(H * (sq ? 0.26 : 0.32), m + lgH + g.mm(3));
      if (style === 'band') {
        const dk = lum0(solid(P.a1, '#000000')) < 0.42, lg = b.logo(W / 2, 0, W - m * 2, dk, { align: 'center', maxH: lgH });
        L0.push(b.rect(0, 0, W, bh, P.a1, { name: 'Өнгөт хэсэг' })); b.shift(lg.layers, 0, m + Math.max(0, (bh - m - g.mm(2.5) - lg.h) / 2)); L0.push(...lg.layers); logo = false;
      } else L0.push(b.photo(0, 0, 0, W, bh), b.rect(0, bh, W, g.mm(0.9), P.a1, { name: 'Зураас' }));
      top = bh + g.mm(3);
    } else if (style === 'frame') {
      const fi = g.safe + g.mm(1.2);
      L0.push(b.rect(fi, fi, W - fi * 2, H - fi * 2, 'transparent', { stroke: alpha(solid(P.a1, '#888888'), 0.7), strokeW: hl(g), name: 'Хүрээ' }));
      m = fi + g.mm(2.6); top = m; bot = H - m;
    } else if (style === 'corner') {
      L0.push(b.ell(W * 0.78, -W * 0.22, W * 0.44, W * 0.44, P.a1, { name: 'Чимэглэл' }), b.ell(-W * 0.1, H - W * 0.1, W * 0.2, W * 0.2, alpha(solid(P.a2, '#888888'), 0.85), { name: 'Чимэглэл' }));
      al = 'left'; o = { dot: true };
    } else if (style === 'minimal') { al = 'left'; o = { rule: alpha(solid(P.ink, '#000000'), 0.35), tc: P.mute }; }
    else { const sb = g.mm(1.6); L0.push(b.rect(0, H - sb, W, sb, P.a1, { name: 'Зураас' })); bot = H - Math.max(m, sb + g.mm(2.5)); }
    const st = bcBlock(g, b, m, W - m * 2, top, bot, { align: al, logo, onDark: P.dark, ns: sq ? 13 : 15, logoH: g.mm(sq ? 7 : 9), logoW: (W - m * 2) * (al === 'left' ? 0.6 : 0.75), ...o });
    L0.push(...st.layers);
    return { bg: P.bg, layers: L0 };
  };
  L.bcClassic = { name: 'Сонгодог', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'line');
    const { W, H, P } = g, m = bcM(g), sb = g.mm(1.6), cx = W * 0.47, bot = H - Math.max(m, sb + g.mm(2.5)), lw = cx - m - g.mm(3);
    const ls = [b.rect(0, H - sb, W, sb, P.a1, { name: 'Зураас' }), b.rect(cx, m, hl(g), bot - m, alpha(solid(P.mute, '#888888'), 0.35), { name: 'Зураас' })];
    const lg = b.logo(m, m, lw, P.dark, { maxH: Math.min(g.mm(9), H * 0.22) }); ls.push(...lg.layers);
    const nb = bcBlock(g, b, m, lw, m + lg.h + g.mm(4), bot, { noC: true, va: 'bottom', ns: 15 });
    ls.push(b.rect(m, Math.min(...nb.layers.map((l) => l.y)) - g.mm(2.2), g.mm(8), Math.max(3, g.mm(0.6)), P.a2, { name: 'Зураас' }), ...nb.layers);
    const x = cx + g.mm(3.5);
    ls.push(...bcBlock(g, b, x, W - x - m, m, bot, { noName: true, dot: true }).layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bcCenter = { name: 'Төвд', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'frame');
    const { W, H, P } = g, fi = g.safe + g.mm(1.2), m = fi + g.mm(2.8);
    const ls = [b.rect(fi, fi, W - fi * 2, H - fi * 2, 'transparent', { stroke: alpha(solid(P.a1, '#888888'), 0.6), strokeW: hl(g), name: 'Хүрээ' })];
    ls.push(...bcBlock(g, b, m, W - m * 2, m, H - m, { align: 'center', logo: H > g.mm(42), onDark: P.dark, pack: true, ns: 15, logoH: g.mm(7), cc: P.mute }).layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bcSplit = { name: 'Хоёр өнгө', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'band');
    const { W, H, P } = g, m = bcM(g), sw = W * 0.36, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), i = info(g);
    const ls = [b.rect(0, 0, sw, H, P.a1, { name: 'Өнгөт хэсэг' })];
    const ps = stack([P2(b.logo(sw / 2, 0, sw - m * 2, ic === '#FFFFFF', { align: 'center', maxH: Math.min(g.mm(12), H * 0.3) }), g.mm(2.2)), G(i.slogan ? T(b, g, { text: i.slogan, x: m, y: 0, w: sw - m * 2, size: g.pt(7.5), color: alpha(ic, 0.85), align: 'center', name: 'Уриа' }) : null, 0)], 0);
    vfit(b, ps.layers, m, H - m); ls.push(...ps.layers);
    const x = sw + g.mm(4);
    ls.push(...bcBlock(g, b, x, W - x - m, m, H - m, { dot: true, dotc: P.a1, tc: P.a2 === '#FFFFFF' ? P.ink : P.a2 }).layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bcBand = { name: 'Тууз', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'band');
    const { W, H, P } = g, m = bcM(g), bgc = solid(P.a2, '#333333'), ic = ink(g, bgc), i = info(g), gp = g.mm(4), cw = (W - m * 2 - gp) / 2;
    let c1, c2, bh;
    for (const k of KS) {
      const cs = Math.max(g.pt(7.5), g.pt(8.5) * k), o = { size: cs, color: ic, weight: 600, gap: cs * 0.34 };
      c1 = lines(b, g, [[i.phone, 'Утас'], [i.email, 'Имэйл']], m, 0, cw, o); c2 = lines(b, g, [[i.web, 'Вэб'], [i.addr, 'Хаяг']], m + cw + gp, 0, cw, o);
      bh = Math.max(c1.h, c2.h) + m + g.mm(2.6); if (bh <= H * 0.42) break;
    }
    const ch = Math.max(c1.h, c2.h); b.shift(c1.layers, 0, H - m - ch); b.shift(c2.layers, 0, H - m - ch);
    const ls = [b.rect(0, H - bh, W, bh, P.a2, { name: 'Тууз' }), b.rect(0, H - bh - g.mm(0.9), W, g.mm(0.9), P.a1, { name: 'Зураас' }), ...c1.layers, ...c2.layers];
    // дээд хэсэг: том нэр (зүүн) ба лого (баруун) — голдоо тэнцвэртэй
    const tb = H - bh - g.mm(0.9) - g.mm(2.5), lgw = W * 0.3;
    const lg = b.logo(W - m, 0, lgw, P.dark, { align: 'right', maxH: Math.min(g.mm(12), (tb - m) * 0.75) }); b.shift(lg.layers, 0, m + (tb - m - lg.h) / 2); ls.push(...lg.layers);
    const st = bcBlock(g, b, m, W - m * 2 - lgw - g.mm(4), m, tb, { noC: true, ns: 18 });
    ls.push(...st.layers);
    if (i.slogan && st.end + g.mm(1.5) + g.pt(7.5) * 1.2 < tb) ls.push(T(b, g, { text: i.slogan, x: m, y: b.bottom(st.layers) + g.mm(1.5), w: W - m * 2 - lgw - g.mm(4), size: g.pt(7.5), color: P.mute, name: 'Уриа' }));
    return { bg: P.bg, layers: ls };
  } };
  L.bcCorner = { name: 'Булан', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'corner');
    const { W, H, P } = g, m = bcM(g), w = W - H * 0.6 - m - g.mm(2);
    const ls = [b.ell(W - H * 0.55, -H * 0.45, H * 1.1, H * 1.1, P.a1, { name: 'Чимэглэл' }), b.ell(W - H * 0.3, H * 0.45, H * 0.7, H * 0.7, alpha(solid(P.a2, '#888888'), 0.85), { name: 'Чимэглэл' })];
    ls.push(...bcBlock(g, b, m, w, m, H - m, { logo: true, onDark: P.dark, dot: true, logoH: g.mm(7), logoW: w * 0.7 }).layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bcMinimal = { name: 'Минимал', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'minimal');
    const { W, H, P } = g, m = bcM(g), w = W * 0.64 - m;
    if (H < g.mm(42)) { // нарийн карт: зүүн — лого, нэр; баруун — холбоо барих
      const cx = W * 0.47, x = cx + g.mm(3.5);
      return { bg: P.bg, layers: [b.rect(cx, m, hl(g), H - m * 2, alpha(solid(P.ink, '#000000'), 0.25), { name: 'Зураас' }), ...bcBlock(g, b, m, cx - m - g.mm(3), m, H - m, { noC: true, logo: true, onDark: P.dark, logoH: g.mm(6), tc: P.mute, ns: 14 }).layers, ...bcBlock(g, b, x, W - x - m, m, H - m, { noName: true }).layers] };
    }
    const ls = [...b.logo(W - m, m, W * 0.28, P.dark, { align: 'right', maxH: Math.min(g.mm(8), H * 0.2) }).layers];
    ls.push(...bcBlock(g, b, m, w, m, H - m, { rule: alpha(solid(P.ink, '#000000'), 0.3), tc: P.mute, ns: 15 }).layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bcPhoto = { name: 'Зурагтай', print: true, f(g, b) {
    if (!hz(g)) return bcVert(g, b, 'photo');
    const { W, H, P } = g, m = bcM(g), pw = W * 0.36, x = pw + g.mm(4.5), w = W - x - m;
    const ls = [b.photo(0, 0, 0, pw, H), b.rect(pw, 0, g.mm(0.9), H, P.a1, { name: 'Зураас' })];
    ls.push(...bcBlock(g, b, x, w, m, H - m, { logo: true, onDark: P.dark, dot: true, logoH: g.mm(7), logoW: w * 0.6 }).layers);
    return { bg: P.bg, layers: ls };
  } };

  // ар тал: лого, уриа, үйлчилгээ, вэб + QR код (вэб рүү)
  L.bcBack = { name: 'Ар тал', print: true, f(g, b) {
    const { W, H, P } = g, m = bcM(g), bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), dk = ic === '#FFFFFF', i = info(g);
    const sv = (g.ctx.brand?.services || []).filter(Boolean).slice(0, 3).join('  ·  ');
    const ls = [b.ell(-H * 0.4, H * 0.5, H, H, alpha(ic, 0.08), { name: 'Чимэглэл' })];
    const txt = (x, w, al, k) => stack([
      P2(b.logo(al === 'center' ? x + w / 2 : x, 0, w * 0.85, dk, { align: al, maxH: Math.min(g.mm(13), H * 0.26) * k }), g.mm(2.6) * k),
      G(i.slogan ? T(b, g, { text: i.slogan, x, y: 0, w, size: Math.max(g.pt(7.5), g.pt(9) * k), weight: 600, upper: true, ls: 0.06, color: alpha(ic, 0.9), align: al, name: 'Уриа' }) : null, g.mm(1.6)),
      G(sv ? T(b, g, { text: sv, x, y: 0, w, size: Math.max(g.pt(7.5), g.pt(8) * k), color: alpha(ic, 0.8), align: al, name: 'Үйлчилгээ' }) : null, g.mm(1.6)),
      P2(lines(b, g, [[i.web, 'Вэб']], x, 0, w, { size: Math.max(g.pt(7.5), g.pt(8.5) * k), weight: 700, color: ic, icc: ic, align: al }), 0),
    ], 0);
    const cap = (x, y, w) => T(b, g, { text: 'Скан хийнэ үү', x, y, w, size: g.pt(7), color: alpha(ic, 0.85), align: 'center', name: 'QR тайлбар' });
    const capH = g.pt(7) * 1.15 + g.mm(1);
    if (hz(g)) {
      const s = Math.max(g.mm(15), Math.min(g.mm(18), H - m * 2 - capH)), qx = W - m - s, qy = (H - s - capH) / 2;
      ls.push(qrAt(g, qx, qy, s), cap(qx - g.mm(2), qy + s + g.mm(1), s + g.mm(4)));
      const w = qx - m - g.mm(5); let st;
      for (const k of [1, 0.85, 0.7]) { st = txt(m, w, 'left', k); if (st.end <= H - m * 2) break; }
      vfit(b, st.layers, m, H - m); ls.push(...st.layers);
    } else {
      const s = Math.max(g.mm(15), Math.min(g.mm(20), W * 0.42)), qx = (W - s) / 2, qy = H - m - capH - s;
      ls.push(qrAt(g, qx, qy, s), cap(m, qy + s + g.mm(1), W - m * 2));
      const bot = qy - g.mm(3); let st;
      for (const k of [1, 0.85, 0.7, 0.6]) { st = txt(m, W - m * 2, 'center', k); if (st.end <= bot - m) break; }
      vfit(b, st.layers, m, bot); ls.push(...st.layers);
    }
    return { bg: P.a1, layers: ls };
  } };

  // ---- меню: хэсэг, нэр, үнэ (1–3 багана). Үсэг ≥ 8pt (тайлбар ≥ 7pt); багтахгүй бол бага ач холбогдолтойг хасна ----
  const menuBlock = (b, g, x, y, w, h, o = {}) => {
    const { P } = g, ink0 = o.ink || P.ink, mute0 = o.mute || P.mute, acc = o.acc || P.a1;
    const fI = g.pt(8), fD = g.pt(7), fS = g.pt(9.5), kMin = Math.min(1, fI / 34);
    const place = (secs, k, cols, part) => {
      const isz = Math.max(34 * k, fI), dsz = Math.max(24 * k, fD), hsz = Math.max(32 * k, fS), sp = Math.max(22 * k, isz * 0.5), sg = Math.max(26 * k, isz * 0.7);
      const gap = Math.max(56 * k, g.mm(6)), cw = (w - gap * (cols - 1)) / cols;
      if (cols > 1 && cw < isz * 12.6) return null; // нэр, үнэ давхцахгүй байх өргөн
      const out = []; let col = 0, yy = y;
      const room = (need) => { if (yy + need <= y + h) return true; col++; yy = y; return col < cols && yy + need <= y + h; };
      const rowH = (it) => isz * 1.25 + (it[2] ? dsz * 1.35 : 0) + sp;
      for (const s of secs) {
        const hs = T(b, g, { text: s.t, x: 0, y: 0, w: cw, size: hsz, weight: 800, family: g.F.h, upper: true, ls: 0.08, color: acc, name: 'Хэсэг' });
        if (!room(hs._h + 14 * k + rowH(s.it[0]))) return part ? out : null;
        const cx = x + col * (cw + gap);
        hs.x = cx; hs.y = yy; out.push(hs, b.rect(cx, yy + hs._h + 6 * k, Math.max(70 * k, isz * 2), Math.max(4 * k, g.mm(0.5)), alpha(solid(acc, '#888888'), 0.7), { name: 'Зураас' }));
        yy += hs._h + sg;
        for (const it of s.it) {
          if (!room(rowH(it))) return part ? out : null;
          const cx2 = x + col * (cw + gap);
          // урт үнэ («120,000₮-өөс») хүрээнээс халихгүй — багтаатал багасна
          const pr = b.fit({ text: it[1], x: cx2 + cw * 0.6, y: yy, w: cw * 0.4, family: g.F.b, weight: 800, color: ink0, align: 'right', name: 'Үнэ' }, isz, Math.max(g.pt(6.6), isz * 0.55), 1);
          const nm = T(b, g, { text: it[0], x: cx2, y: yy, w: cw * 0.58, size: isz, weight: 600, color: ink0, name: 'Нэр' });
          out.push(nm, pr);
          let yb = yy + Math.max(nm._h, pr._h);
          if (it[2]) { const d = T(b, g, { text: it[2], x: cx2, y: yb + 2 * k, w: cw * 0.7, size: dsz, color: mute0, name: 'Тайлбар' }); out.push(d); yb += d._h + 2 * k; }
          out.push(b.rect(cx2, yb + sp * 0.4, cw, 2, alpha(solid(mute0, '#888888'), 0.28), { name: 'Шугам' }));
          yy = yb + sp;
        }
        yy += sg;
      }
      return out;
    };
    let secs = (g.C.sec || []).map((s) => ({ t: s.t, it: s.it.slice() }));
    const tryAll = (ss, ks) => { for (const k of ks) for (const cols of [1, 2, 3]) { const r = place(ss, k, cols, false); if (r) return r; } return null; };
    const ks = []; for (let k = 1.8; k > kMin; k *= 0.93) ks.push(k); ks.push(kMin);
    let r = tryAll(secs, ks);
    // багтахгүй: эхлээд тайлбарыг, дараа нь хамгийн урт хэсгийн сүүлийн мөрийг (хэсэг бүрт 2-оос доош болвол сүүлийн хэсгийг) хасна
    if (!r) { secs = secs.map((s) => ({ ...s, it: s.it.map((it) => it.slice(0, 2)) })); r = tryAll(secs, [kMin]); }
    while (!r && secs.reduce((a, s) => a + s.it.length, 0) > 1) {
      const big = secs.reduce((a, s) => (s.it.length > a.it.length ? s : a));
      if (big.it.length > 2 || secs.length === 1) big.it.pop(); else secs.pop();
      secs = secs.filter((s) => s.it.length);
      r = tryAll(secs, [kMin]);
    }
    if (!r) r = place(secs, kMin, 1, true);
    b.fitIn(r, y, y + h); return r;
  };
  // доод мөр (bot — доод ирмэг)
  // доод мөр: уриалга · утас · вэб (иконтой нэг мөр; багтахгүй бол энгийн текст). { layers, y }
  const footer = (b, g, bot, o = {}) => {
    const i = info(g), x = o.x ?? g.m, w = o.w ?? g.W - g.m * 2, s = Math.max(26, g.pt(8.5)), lo = { size: s, weight: 600, color: o.color || g.P.mute, align: o.align || 'center' };
    const segs = [[g.C.c, 'Холбоо барих'], [i.phone, 'Утас'], [i.web, 'Вэб']].filter((z) => z[0]);
    let r = lines(b, g, [{ segs }], x, 0, w, lo);
    if (r.layers.length === 1) { const t = T(b, g, { text: segs.map((z) => z[0]).join('   ·   '), x, y: 0, w, size: s, weight: 600, color: lo.color, align: lo.align, name: 'Холбоо барих' }); r = { layers: [t], h: t._h }; }
    b.shift(r.layers, 0, bot - r.h);
    return { layers: r.layers, y: bot - r.h };
  };
  const fbot = (g) => g.H - Math.max(g.m * 0.8, g.safe + g.mm(3));
  L.mnClassic = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, m, C } = g, fi = Math.max(m * 0.45, g.safe + g.mm(1.5));
    const ls = [b.rect(fi, fi, W - fi * 2, H - fi * 2, 'transparent', { stroke: alpha(solid(P.a1, '#888888'), 0.55), strokeW: 3, name: 'Хүрээ' })];
    const lg = b.logo(W / 2, m * 0.95, 300, P.dark, { align: 'center' });
    const st = stack([P2({ layers: lg.layers, h: lg.h }, 24), G(b.kick(C.k, m, 0, W - m * 2, { align: 'center' }), 10), G(b.head(C.h, m, 0, W - m * 2, g.wide ? 70 : 84, 2, { align: 'center', maxH: H * 0.16 }), 12), G(C.s && b.body(C.s, m, 0, W - m * 2, 28, { align: 'center' }), 0)], m * 0.95);
    ls.push(...st.layers);
    const ft = footer(b, g, H - Math.max(m * 0.95, fi + g.mm(4)));
    ls.push(...menuBlock(b, g, m * 1.1, st.end + 50, W - m * 2.2, ft.y - st.end - 90), ...ft.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.mnPhoto = { name: 'Зурагтай', print: true, f(g, b) {
    const { W, H, P, m, C } = g;
    const ph = H * (g.wide ? 0.34 : g.tall ? 0.24 : 0.28);
    const ls = [b.photo(0, 0, 0, W, ph), b.rect(0, ph * 0.35, W, ph * 0.65, 'lg(#00000000,#000000C0,180)', { name: 'Сүүдэр' })];
    const lg = b.logo(W - m, m * 0.7, 260, true, { align: 'right' }); ls.push(...lg.layers);
    const kk = b.kick(C.k, m, 0, W - m * 2, { color: '#FFFFFF' });
    const st = stack([G(kk, 6), G(b.head(C.h, m, 0, W - m * 2, 80, 2, { color: '#FFFFFF', maxH: Math.min(ph * 0.5, ph - m * 0.55 - (m * 0.7 + lg.h + 24) - kk._h - 6) }), 0)], 0);
    b.shift(st.layers, 0, ph - m * 0.55 - (st.end)); ls.push(...st.layers);
    ls.push(b.rect(0, ph, W, 12, P.a1, { name: 'Зураас' }));
    const ft = footer(b, g, fbot(g));
    ls.push(...menuBlock(b, g, m, ph + m * 0.8, W - m * 2, ft.y - ph - m * 1.3), ...ft.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.mnBoard = { name: 'Самбар', print: true, f(g, b) {
    const { W, H, P, m, C } = g;
    const bgc = P.dark ? P.bg : '#1E2320', ic = '#FFFFFF', acc0 = solid(P.a1, '#E8C468'), acc = lum0(acc0) < 0.18 ? mixW(acc0, 0.6) : acc0;
    const f1 = Math.max(m * 0.4, g.safe + g.mm(1.5)), f2 = f1 + Math.max(m * 0.15, g.mm(1.5)), pd = Math.max(m * 1.1, f2 + g.mm(4));
    const ls = [b.rect(f1, f1, W - f1 * 2, H - f1 * 2, 'transparent', { stroke: alpha(acc, 0.8), strokeW: 4, radius: 18, name: 'Хүрээ' }), b.rect(f2, f2, W - f2 * 2, H - f2 * 2, 'transparent', { stroke: alpha(acc, 0.35), strokeW: 2, radius: 12, name: 'Хүрээ' })];
    const st = stack([G(b.kick(C.k, pd, 0, W - pd * 2, { align: 'center', color: acc }), 10), G(b.head(C.h, pd, 0, W - pd * 2, g.wide ? 74 : 92, 2, { align: 'center', color: ic, maxH: H * 0.17 }), 12), G(C.s && b.body(C.s, pd, 0, W - pd * 2, 28, { align: 'center', color: alpha(ic, 0.75) }), 0)], pd);
    ls.push(...st.layers);
    const lg = b.logo(W / 2, 0, 220, true, { align: 'center' }); b.shift(lg.layers, 0, H - pd - lg.h);
    const ft = footer(b, g, lg.layers[0].y - 20, { color: alpha(ic, 0.7) });
    ls.push(...menuBlock(b, g, pd, st.end + 46, W - pd * 2, ft.y - st.end - 80, { ink: ic, mute: alpha(ic, 0.6), acc }), ...ft.layers, ...lg.layers);
    return { bg: bgc, layers: ls };
  } };
  L.mnSide = { name: 'Хажуу зураг', print: true, f(g, b) {
    const { W, H, P, m, C } = g;
    if (!g.wide && H < W * 1.2) return L.mnPhoto.f(g, b);
    const ls = [];
    if (g.wide) {
      const pw = W * 0.34; ls.push(b.photo(0, 0, 0, pw, H), b.rect(pw, 0, 10, H, P.a1, { name: 'Зураас' }));
      const x = pw + m * 0.8, w = W - x - m * 0.8;
      ls.push(...b.logo(m * 0.7, m * 0.7, pw - m * 1.4, true).layers);
      const st = stack([G(b.kick(C.k, x, 0, w), 6), G(b.head(C.h, x, 0, w, 60, 1, { maxH: H * 0.14 }), 0)], m * 0.8);
      ls.push(...st.layers);
      const ft = footer(b, g, fbot(g), { x, w, align: 'left' });
      ls.push(...menuBlock(b, g, x, st.end + 34, w, ft.y - st.end - 60), ...ft.layers);
      return { bg: P.bg, layers: ls };
    }
    // босоо (DL г.м): дээр/доор хоёр жижиг зураг
    const ph = H * 0.16;
    ls.push(b.photo(0, 0, 0, W, ph), b.photo(1, 0, H - ph, W, ph));
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2, { align: 'center' }), 8), G(b.head(C.h, m, 0, W - m * 2, 90, 2, { align: 'center', maxH: H * 0.1 }), 0)], ph + m * 0.7);
    ls.push(...st.layers);
    const ft = footer(b, g, H - ph - m * 0.6);
    ls.push(...menuBlock(b, g, m, st.end + 40, W - m * 2, ft.y - st.end - 70), ...ft.layers);
    return { bg: P.bg, layers: ls };
  } };

  // ---- брошур (3 нугалаа, roll fold): дотогш нугалагдах хэсэг 2 мм нарийн.
  // A4: дотор тал 100 | 100 | 97 мм, гадна тал 97 | 100 | 100 мм. Нугалааны шугам нь хэвлэгдэхгүй (нуугдмал) ----
  const panels = (g, outside) => { const f = g.mmW ? g.mm(g.mmW / 3 - 2) : g.W / 3, p = (g.W - f) / 2; return outside ? [[0, f], [f, p], [f + p, p]] : [[0, p], [p, p], [p * 2, f]]; };
  const fold = (b, g, pn) => pn.slice(1).map(([x]) => b.rect(x - 1, 0, 2, g.H, '#88888880', { name: 'Нугалааны шугам (хэвлэхгүй)', hide: true, lock: true }));
  const brPad = (g) => Math.max(34, g.safe + g.mm(5));
  L.trOutside = { name: 'Гадна тал', print: true, f(g, b) {
    const { W, H, P, C } = g;
    if (!g.wide) return null;
    const pn = panels(g, true), pm = brPad(g), i = info(g), ls = [];
    // 1-р хэсэг (дотогш нугалагдах): бидний тухай + жагсаалт
    const [x1, w1] = pn[0], cw1 = w1 - pm * 2; let s1;
    for (const k of [1, 0.9, 0.8, 0.7]) {
      s1 = stack([G(b.kick('Бидний тухай', x1 + pm, 0, cw1, { size: g.pt(9.5) }), g.mm(3)), G(T(b, g, { text: C.ab, x: x1 + pm, y: 0, w: cw1, size: g.pt(11) * k, lh: 1.5, color: P.mute, name: 'Танилцуулга' }), g.mm(6) * k), P2(lines(b, g, C.l || [], x1 + pm, 0, cw1, { size: g.pt(12.5) * k, dot: true, weight: 700, gap: g.mm(3) * k }), 0)], 0);
      if (s1.end <= H - pm * 2) break;
    }
    vfit(b, s1.layers, pm, H - pm); ls.push(...s1.layers);
    // 2-р хэсэг (ар тал): лого, уриалга, холбоо барих, QR
    const [x2, w2] = pn[1], cw2 = w2 - pm * 2, qs = Math.min(g.mm(24), cw2 * 0.5);
    ls.push(b.rect(x2, 0, w2, H, P.bg2, { name: 'Дэвсгэр' }));
    const lg = b.logo(x2 + w2 / 2, 0, cw2 * 0.8, P.dark, { align: 'center', maxH: g.mm(16) });
    const qr = qrAt(g, x2 + (w2 - qs) / 2, 0, qs);
    const s2 = stack([P2({ layers: lg.layers, h: lg.h }, g.mm(6)), G(T(b, g, { text: C.c, x: x2 + pm, y: 0, w: cw2, size: g.pt(14), weight: 800, family: g.F.h, color: P.ink, align: 'center', name: 'Уриалга' }), g.mm(4)), P2(lines(b, g, contacts(g), x2 + pm, 0, cw2, { size: g.pt(10), align: 'center', color: P.mute, gap: g.mm(1.6) }), g.mm(7)), G(qr, g.mm(1.5)), G(T(b, g, { text: 'Скан хийж вэбсайтад зочлоорой', x: x2 + pm, y: 0, w: cw2, size: g.pt(8), color: P.mute, align: 'center', name: 'QR тайлбар' }), 0)], 0);
    vfit(b, s2.layers, pm, H - pm); ls.push(...s2.layers);
    // 3-р хэсэг (нүүр): зураг, гарчиг, лого
    const [x3, w3] = pn[2], cw3 = w3 - pm * 2, ph = H * 0.5;
    ls.push(b.photo(0, x3, 0, w3, ph), b.rect(x3, ph, w3, g.mm(2), P.a1, { name: 'Зураас' }));
    const lg3 = b.logo(x3 + pm, 0, cw3 * 0.6, P.dark, { maxH: g.mm(12) }); b.shift(lg3.layers, 0, H - pm - lg3.h); ls.push(...lg3.layers);
    const top3 = ph + g.mm(6), bot3 = H - pm - lg3.h - g.mm(6);
    const s3 = stack([G(b.kick(C.k, x3 + pm, 0, cw3, { size: g.pt(9.5) }), g.mm(2.5)), G(b.fit({ text: C.h, x: x3 + pm, y: 0, w: cw3, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.04, color: P.ink, name: 'Гарчиг' }, g.pt(30), g.pt(14), 3, (bot3 - top3) * 0.55), g.mm(3)), G(T(b, g, { text: C.s, x: x3 + pm, y: 0, w: cw3, size: g.pt(11), color: P.mute, name: 'Текст' }), 0)], 0);
    vfit(b, s3.layers, top3, bot3); ls.push(...s3.layers);
    ls.push(...fold(b, g, pn));
    return { bg: P.bg, layers: ls };
  } };
  L.trInside = { name: 'Дотор тал', print: true, f(g, b) {
    const { W, H, P, C } = g;
    if (!g.wide) return null;
    const pn = panels(g, false), pm = brPad(g), ls = [];
    (C.l || []).slice(0, 3).forEach((t, k) => {
      const [x, pw] = pn[k], cw = pw - pm * 2;
      if (k === 1) ls.push(b.rect(x, 0, pw, H, P.bg2, { name: 'Дэвсгэр' }));
      const st = stack([G(T(b, g, { text: String(k + 1).padStart(2, '0'), x: x + pm, y: 0, w: cw, size: g.pt(30), weight: 900, family: g.F.h, color: P.a1, name: 'Дугаар' }), g.mm(1.5)), G(b.fit({ text: t, x: x + pm, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.05, color: P.ink, name: 'Гарчиг' }, g.pt(20), g.pt(12), 2), g.mm(3.5)), G(T(b, g, { text: C.pl?.[k] || '', x: x + pm, y: 0, w: cw, size: g.pt(11), lh: 1.5, color: P.mute, name: 'Текст' }), 0)], 0);
      const ph = Math.max(H * 0.25, Math.min(H * 0.55, H - pm * 2 - g.mm(7) - st.end));
      ls.push(b.photo(k, x + pm, pm, cw, ph, { radius: g.mm(2.5) }));
      b.shift(st.layers, 0, pm + ph + g.mm(7)); ls.push(...st.layers);
    });
    ls.push(...fold(b, g, pn));
    return { bg: P.bg, layers: ls };
  } };

  // ---- гарын авлага ----
  L.gdCover = { name: 'Нүүр', print: true, f(g, b) {
    const { W, H, P, m, C } = g;
    const ph = H * 0.55, ks = Math.max(24, g.pt(8)), bh = Math.max(80, ks * 2.4);
    const ls = [b.photo(0, 0, 0, W, ph), b.rect(m, ph - bh / 2, W * 0.42, bh, P.a1, { name: 'Шошгоны дэвсгэр' })];
    ls.push(T(b, g, { text: C.k, x: m + 24, y: ph - bh / 2 + (bh - ks * 1.15) / 2, w: W * 0.42 - 48, size: ks, weight: 800, upper: true, ls: 0.06, color: on(solid(P.a1, '#000000')), name: 'Шошго' }));
    const st = stack([G(b.head(C.h, m, 0, W - m * 2, 110, 2, { maxH: H * 0.2 }), 20), G(b.body(C.s, m, 0, W - m * 2, 34), 0)], ph + bh / 2 + 50);
    ls.push(...st.layers);
    // лого доод захад: өндрөө хязгаарлаж, доод талаар нь зангидна (аюулгүй бүсээс гарахгүй)
    const lg = b.logo(m, 0, 280, P.dark, { maxH: Math.max(40, g.mm(12)) }); b.shift(lg.layers, 0, H - m - lg.h);
    ls.push(b.rect(0, H - 14, W, 14, P.a2, { name: 'Зураас' }), ...lg.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.gdSteps = { name: 'Алхмууд', print: true, f(g, b) {
    const { W, H, P, m, C } = g;
    const ls = [b.rect(0, 0, W, 14, P.a1, { name: 'Зураас' })];
    const hd = stack([G(b.kick(C.k, m, 0, W - m * 2), 8), G(b.head(C.h, m, 0, W - m * 2, 80, 2, { maxH: H * 0.14 }), 0)], m * 1.1);
    ls.push(...hd.layers);
    const steps = C.st || [];
    const cols = g.wide ? 2 : 1, gap = 50, cw = (W - m * 2 - gap * (cols - 1)) / cols;
    const top = hd.end + 50, bot = H - m - 70;
    let out = [];
    for (let k = 2.2; k > 0.4; k *= 0.92) {
      out = []; let col = 0, y = top, ok = true;
      const s1 = Math.max(36 * k, g.pt(9.5)), s2 = Math.max(27 * k, g.pt(8)), d = Math.max(70 * k, s1 * 1.9);
      for (const [i, s] of steps.entries()) {
        const x = m + col * (cw + gap);
        const t1 = T(b, g, { text: s[0], x: x + d + 24, y, w: cw - d - 24, size: s1, weight: 800, family: g.F.h, color: P.ink, name: 'Алхам' });
        const t2 = T(b, g, { text: s[1], x: x + d + 24, y: y + t1._h + 6, w: cw - d - 24, size: s2, lh: 1.4, color: P.mute, name: 'Тайлбар' });
        const hh = Math.max(d, t1._h + 6 + t2._h);
        if (y + hh > bot) { if (col + 1 < cols) { col++; y = top; continue; } ok = false; break; }
        const c = b.ell(x, y, d, d, P.a1, { name: 'Дугаар' });
        const n = T(b, g, { text: String(i + 1), x, y: y + (d - s1 * 0.94 * 1.15) / 2, w: d, size: s1 * 0.94, weight: 900, color: on(solid(P.a1, '#000000')), align: 'center', name: 'Дугаар' });
        out.push(c, n, t1, t2); y += hh + Math.max(40 * k, s2);
      }
      if (ok) break;
    }
    ls.push(...out);
    const ws = Math.max(28, g.pt(8.5));
    ls.push(...b.logo(m, H - m - 60, 280, P.dark, { maxH: 60 }).layers, ...lines(b, g, [[info(g).web, 'Вэб']], W / 2, H - m - ws * 1.4, W / 2 - m, { size: ws, color: P.mute, align: 'right' }).layers);
    return { bg: P.bg, layers: ls };
  } };

  // ---- ролл-ап: дээд 30 мм (хөндлөвч), доод 150 мм (хайрцаг) харагдахгүй — агуулга энэ бүсэд орохгүй ----
  const rlZone = (g) => (g.mmW ? [g.mm(30), g.H - g.mm(150)] : [0, g.H]);
  L.rlTall = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, m, C } = g, [zt, zb] = rlZone(g), y0 = Math.max(m * 1.4, zt + g.mm(15));
    const ls = [];
    const lg = b.logo(W / 2, y0, W * 0.7, P.dark, { align: 'center', maxH: 220 }); ls.push(...lg.layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2, { align: 'center', size: 52 }), 24), G(b.head(C.h, m, 0, W - m * 2, 120, 3, { align: 'center', maxH: H * 0.18 }), 28), G(b.body(C.s, m, 0, W - m * 2, 52, { align: 'center' }), 0)], y0 + lg.h + 80);
    ls.push(...st.layers);
    const bh = H * 0.12, pt = st.end + 80;
    let li, ph;
    // жагсаалт өнгөт доод хэсэг рүү орохгүй: багасгасаар багтахгүй бол зураггүйгээр
    for (const k of [1, 0.85, 0.72, 0.6, 0.5, 0.42]) { li = lines(b, g, C.l || [], m * 1.6, 0, W - m * 3.2, { size: 64 * k, dot: true, weight: 700, gap: 40 * k, name: 'Мөр' }); ph = zb - bh - 60 - li.h - 90 - pt; if (ph >= H * 0.1) break; }
    ph = Math.min(H * 0.3, ph);
    if (ph > H * 0.05) { ls.push(b.photo(0, m, pt, W - m * 2, ph, { radius: 28 })); b.shift(li.layers, 0, pt + ph + 90); }
    else { ph = 0; b.shift(li.layers, 0, Math.max(pt, zb - bh - g.mm(8) - li.h)); }
    ls.push(...li.layers);
    const bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), i = info(g);
    // өнгөт доод хэсэг хайрцаг руу үргэлжилнэ (харагдах хэсэгт bh өндөртэй)
    ls.push(b.rect(0, zb - bh, W, H - zb + bh, P.a1, { name: 'Доод хэсэг' }));
    const c = lines(b, g, [C.c, [i.phone, 'Утас'], [i.web, 'Вэб']], m, 0, W - m * 2, { size: 60, align: 'center', color: ic, weight: 700, gap: 18 });
    b.shift(c.layers, 0, zb - bh + Math.max(g.mm(6), (bh - c.h) / 2)); ls.push(...c.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.rlPhoto = { name: 'Том зураг', print: true, f(g, b) {
    const { W, H, P, m, C } = g, [zt, zb] = rlZone(g);
    const ph = H * 0.48;
    const ls = [b.photo(0, 0, 0, W, ph), b.rect(0, ph * 0.55, W, ph * 0.45, 'lg(#00000000,#000000B0,180)', { name: 'Сүүдэр' })];
    ls.push(...b.logo(m, Math.max(m, zt + g.mm(15)), W * 0.6, true, { maxH: 180 }).layers);
    const hd = stack([G(b.kick(C.k, m, 0, W - m * 2, { color: '#FFFFFF', size: 50 }), 20), G(b.head(C.h, m, 0, W - m * 2, 120, 3, { color: '#FFFFFF', maxH: ph * 0.4 }), 0)], 0);
    b.shift(hd.layers, 0, ph - m - hd.end); ls.push(...hd.layers);
    ls.push(b.rect(0, ph, W, 16, P.a1, { name: 'Зураас' }));
    const i = info(g);
    const c = lines(b, g, [[i.phone, 'Утас'], [i.web, 'Вэб'], [i.addr, 'Хаяг']], m, 0, W - m * 2, { size: 50, color: P.mute, weight: 600, gap: 16 });
    b.shift(c.layers, 0, zb - g.mm(10) - c.h); ls.push(...c.layers);
    let st;
    const lim = zb - g.mm(10) - c.h - 60;
    for (const [k, list] of [[1, 1], [0.88, 1], [0.76, 1], [0.65, 1], [0.55, 1], [0.65, 0], [0.5, 0]]) { st = stack([G(b.body(C.s, m, 0, W - m * 2, 56 * k, { color: P.ink }), 60 * k), P2(lines(b, g, list ? C.l || [] : [], m, 0, W - m * 2, { size: 64 * k, dot: true, weight: 700, gap: 40 * k }), 80 * k), P2(b.pill(C.c, m, 0, { size: 56 * k }), 0)], ph + 90); if (st.end <= lim) break; }
    ls.push(...st.layers);
    return { bg: P.bg, layers: ls };
  } };

  // ---- бэлгийн карт / купон: дугаар (үндсэн ба тасдах хэсэгт), хүчинтэй хугацаа, нөхцөл, гарын үсэг, тамга ----
  const NO = 'No. 0001';
  const vTerms = (g) => [[/Хүчинтэй/.test(g.C.s) ? g.C.s : 'Хүчинтэй хугацаа: ____ хүртэл', 'Хугацаа'], ['Бэлэн мөнгөөр солигдохгүй', 'Нөхцөл']];
  const dashes = (b, g, x, y, len, vert, c) => { const out = []; for (let t = g.mm(1); t < len; t += g.mm(4)) out.push(vert ? b.rect(x - g.mm(0.3), y + t, g.mm(0.6), g.mm(2), c, { name: 'Тасархай' }) : b.rect(x + t, y - g.mm(0.3), g.mm(2), g.mm(0.6), c, { name: 'Тасархай' })); return out; };
  L.vcGift = { name: 'Бэлгийн карт', print: true, f(g, b) {
    const { W, H, P, C } = g;
    if (H > W) return L.vcCoupon.f(g, b);
    const m = Math.max(g.safe + g.mm(4), 40), sw = W * 0.28, x2 = W - sw, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc);
    const ls = [b.rect(x2, 0, sw, H, P.a1, { name: 'Тасархай хэсэг' }), ...dashes(b, g, x2, 0, H, true, alpha(solid(P.mute, '#888888'), 0.6))];
    const xr = x2 - g.mm(5), mw = xr - m;
    const lg = b.logo(m, m, mw * 0.45, P.dark, { maxH: g.mm(10) }); ls.push(...lg.layers);
    ls.push(T(b, g, { text: NO, x: xr - mw * 0.4, y: m, w: mw * 0.4, size: g.pt(9), weight: 700, ls: 0.05, color: P.mute, align: 'right', name: 'Дугаар' }));
    // доод мөр: хугацаа, нөхцөл | гарын үсэг | тамга
    const by = H - m, d = g.mm(15), sgw = g.mm(34), fz = g.pt(8);
    const lt = lines(b, g, vTerms(g), m, 0, mw - sgw - d - g.mm(9), { size: fz, color: P.mute, gap: fz * 0.3 }); b.shift(lt.layers, 0, by - lt.h); ls.push(...lt.layers);
    const sg = sigSpot(b, g, xr - d - g.mm(3) - sgw, 0, sgw); b.shift(sg.layers, 0, by - sg.h); ls.push(...sg.layers);
    ls.push(...sealSpot(b, g, xr - d / 2, by - d / 2, d, { label: 'Тамга', size: g.pt(7.5) }));
    const fTop = Math.min(by - lt.h, by - d) - g.mm(4), top = m + lg.h + g.mm(4);
    const showS = !/Хүчинтэй/.test(C.s);
    const st = stack([G(b.kick(C.k, m, 0, mw, { size: Math.max(g.pt(8), 24) }), g.mm(1.5)), G(b.fit({ text: C.h, x: m, y: 0, w: mw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.04, color: P.ink, name: 'Гарчиг' }, g.pt(24), g.pt(12), 2, (fTop - top) * 0.6), g.mm(1.5)), G(showS ? T(b, g, { text: C.s, x: m, y: 0, w: mw, size: g.pt(10), color: P.mute, name: 'Текст' }) : null, 0)], 0);
    vfit(b, st.layers, top, fTop); ls.push(...st.layers);
    // тасдах хэсэг
    const sx = x2 + g.mm(4), sww = W - sx - Math.max(g.safe + g.mm(2.5), g.mm(5));
    const s2 = stack([G(T(b, g, { text: NO, x: sx, y: 0, w: sww, size: g.pt(8.5), weight: 700, ls: 0.05, color: alpha(ic, 0.85), align: 'center', name: 'Дугаар' }), g.mm(3)), G(b.fit({ text: C.n, x: sx, y: 0, w: sww, family: g.F.h, weight: 900, color: ic, align: 'center', name: 'Дүн' }, g.mm(11), g.pt(12), 1), g.mm(3)), G(T(b, g, { text: 'Код', x: sx, y: 0, w: sww, size: g.pt(7.5), upper: true, ls: 0.15, color: alpha(ic, 0.75), align: 'center', name: 'Шошго' }), g.mm(0.6)), G(T(b, g, { text: C.code, x: sx, y: 0, w: sww, size: g.pt(9.5), weight: 800, color: ic, align: 'center', name: 'Код' }), g.mm(3)), G(T(b, g, { text: 'Олгосон: ____.__.__', x: sx, y: 0, w: sww, size: g.pt(7.5), color: alpha(ic, 0.8), align: 'center', name: 'Огноо' }), 0)], 0);
    vfit(b, s2.layers, g.safe + g.mm(3), H - g.safe - g.mm(3)); ls.push(...s2.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.vcCoupon = { name: 'Купон', print: true, f(g, b) {
    const { W, H, P, C } = g, vert = H > W, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), dk = ic === '#FFFFFF', mu = alpha(ic, 0.82);
    const fi = g.safe + g.mm(1.5), m = fi + g.mm(4);
    const ls = [b.rect(fi, fi, W - fi * 2, H - fi * 2, 'transparent', { stroke: alpha(ic, 0.6), strokeW: Math.max(3, g.mm(0.4)), radius: g.mm(3), name: 'Хүрээ' })];
    // тасдах хэсэг: хэвтээ үед баруун, босоо үед доод
    const cut = vert ? H * 0.78 : W * 0.75;
    ls.push(...(vert ? dashes(b, g, fi, cut, W - fi * 2, false, alpha(ic, 0.6)) : dashes(b, g, cut, fi, H - fi * 2, true, alpha(ic, 0.6))));
    const [mx0, my0, mx1, my1] = vert ? [m, m, W - m, cut - g.mm(4)] : [m, m, cut - g.mm(4), H - m], mw = mx1 - mx0;
    // үндсэн хэсгийн доод мөр: хугацаа, нөхцөл + гарын үсэг
    const fz = g.pt(8), sgw = Math.min(g.mm(34), mw * 0.4);
    let fTop;
    if (vert) {
      const sg = sigSpot(b, g, mx0 + (mw - sgw) / 2, 0, sgw, { color: mu }); b.shift(sg.layers, 0, my1 - sg.h);
      const lt = lines(b, g, vTerms(g), mx0, 0, mw, { size: fz, color: mu, align: 'center', gap: fz * 0.3 }); b.shift(lt.layers, 0, my1 - sg.h - g.mm(7) - lt.h);
      ls.push(...lt.layers, ...sg.layers); fTop = my1 - sg.h - g.mm(7) - lt.h - g.mm(4);
    } else {
      const lt = lines(b, g, vTerms(g), mx0, 0, mw - sgw - g.mm(6), { size: fz, color: mu, gap: fz * 0.3 }); b.shift(lt.layers, 0, my1 - lt.h);
      const sg = sigSpot(b, g, mx1 - sgw, 0, sgw, { color: mu }); b.shift(sg.layers, 0, my1 - sg.h);
      ls.push(...lt.layers, ...sg.layers); fTop = my1 - Math.max(lt.h, sg.h) - g.mm(4);
    }
    const noT = T(b, g, { text: NO, x: mx1 - mw * 0.4, y: my0, w: mw * 0.4, size: g.pt(8.5), weight: 700, ls: 0.05, color: mu, align: 'right', name: 'Дугаар' }); ls.push(noT);
    const showS = !/Хүчинтэй/.test(C.s);
    let st;
    for (const k of [1, 0.85, 0.72, 0.6]) {
      st = stack([P2(b.logo(vert ? W / 2 : mx0, 0, mw * 0.4, dk, { align: vert ? 'center' : 'left', maxH: g.mm(vert ? 11 : 9) * k }), g.mm(3) * k), G(T(b, g, { text: C.k, x: mx0, y: 0, w: mw, size: Math.max(g.pt(8), g.pt(10) * k), weight: 800, upper: true, ls: 0.12, color: mu, align: vert ? 'center' : 'left', name: 'Шошго' }), g.mm(1) * k), G(b.fit({ text: C.n, x: mx0, y: 0, w: mw, family: g.F.h, weight: 900, color: ic, align: vert ? 'center' : 'left', lh: 1, name: 'Дүн' }, g.mm(vert ? 26 : 20) * k, g.mm(7), 1), g.mm(1.5) * k), G(T(b, g, { text: C.h, x: mx0, y: 0, w: mw, size: Math.max(g.pt(9), g.pt(13) * k), weight: 700, color: ic, align: vert ? 'center' : 'left', name: 'Гарчиг' }), g.mm(1) * k), G(showS ? T(b, g, { text: C.s, x: mx0, y: 0, w: mw, size: Math.max(g.pt(8), g.pt(9.5) * k), color: mu, align: vert ? 'center' : 'left', name: 'Текст' }) : null, 0)], 0);
      if (st.end <= fTop - my0 - (vert ? noT._h + g.mm(2) : 0)) break;
    }
    vfit(b, st.layers, my0 + (vert ? noT._h + g.mm(2) : 0), fTop); ls.push(...st.layers);
    // тасдах хэсэг: дугаар, код, тамга
    const [sx0, sy0, sx1, sy1] = vert ? [m, cut + g.mm(4), W - m, H - m] : [cut + g.mm(4), m, W - m, H - m], sw = sx1 - sx0, d = Math.min(g.mm(14), (vert ? sy1 - sy0 : sw) * 0.9);
    const sItems = (w, al) => [G(T(b, g, { text: NO, x: sx0, y: 0, w, size: g.pt(8.5), weight: 700, ls: 0.05, color: ic, align: al, name: 'Дугаар' }), g.mm(2)), G(T(b, g, { text: 'Код', x: sx0, y: 0, w, size: g.pt(7.5), upper: true, ls: 0.15, color: mu, align: al, name: 'Шошго' }), g.mm(0.5)), G(T(b, g, { text: C.code, x: sx0, y: 0, w, size: g.pt(9.5), weight: 800, color: ic, align: al, name: 'Код' }), 0)];
    if (vert) {
      const s2 = stack(sItems(sw - d - g.mm(4), 'left'), 0); vfit(b, s2.layers, sy0, sy1); ls.push(...s2.layers, ...sealSpot(b, g, sx1 - d / 2, (sy0 + sy1) / 2, d, { color: ic, label: 'Тамга', size: g.pt(7.5) }));
    } else {
      const s2 = stack(sItems(sw, 'center'), 0); vfit(b, s2.layers, sy0, sy1 - d - g.mm(4)); ls.push(...s2.layers, ...sealSpot(b, g, sx0 + sw / 2, sy1 - d / 2, d, { color: ic, label: 'Тамга', size: g.pt(7.5) }));
    }
    return { bg: P.a1, layers: ls };
  } };

  // ---- өргөмжлөл: дугаар, огноо/хот, 2 гарын үсэг, тамганы байр (Ø38 мм) ----
  const certFoot = (b, g, x0, x1, bot, sc) => {
    const { C, P } = g, w = x1 - x0, fz = g.pt(g.wide ? 10 : 10.5), d = Math.min(g.mm(38), w * 0.3);
    const r2 = /Сертификат/.test(C.k) ? 'Багш' : 'Ерөнхий нягтлан бодогч';
    const sw = Math.min(g.mm(62), (w - d - g.mm(10)) / 2), out = [];
    const s1 = sigSpot(b, g, x0, 0, sw, { label: C.a, size: fz, color: P.ink }), s2 = sigSpot(b, g, x1 - sw, 0, sw, { label: r2, size: fz, color: P.ink });
    const yl = bot - Math.max(s1.h, s2.h); b.shift(s1.layers, 0, yl); b.shift(s2.layers, 0, yl); out.push(...s1.layers, ...s2.layers);
    const dt = T(b, g, { text: '20__ оны __ сарын __', x: x0, y: 0, w: sw, size: fz, color: P.mute, name: 'Огноо' }), ct = T(b, g, { text: 'Улаанбаатар хот', x: x1 - sw, y: 0, w: sw, size: fz, color: P.mute, align: 'right', name: 'Хот' });
    dt.y = ct.y = yl - g.mm(14) - dt._h; out.push(dt, ct);
    out.push(...sealSpot(b, g, (x0 + x1) / 2, bot - d / 2, d, { color: P.mute, size: g.pt(11) }));
    return { layers: out, top: Math.min(dt.y, bot - d) };
  };
  L.ctClassic = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, C } = g, acc = solid(P.a1, '#B8902F');
    const f1 = g.safe + g.mm(3), f2 = f1 + g.mm(2.2), pd = f2 + g.mm(g.wide ? 10 : 9), q = g.mm(3);
    const ls = [b.rect(f1, f1, W - f1 * 2, H - f1 * 2, 'transparent', { stroke: acc, strokeW: Math.max(4, g.mm(1.1)), name: 'Хүрээ' }), b.rect(f2, f2, W - f2 * 2, H - f2 * 2, 'transparent', { stroke: alpha(acc, 0.55), strokeW: hl(g), name: 'Хүрээ' })];
    for (const [cx, cy] of [[f2, f2], [W - f2, f2], [f2, H - f2], [W - f2, H - f2]]) ls.push(b.rect(cx - q / 2, cy - q / 2, q, q, acc, { rot: 45, name: 'Чимэглэл' }));
    const i = info(g), sc = g.wide ? 1 : 1.75;
    ls.push(T(b, g, { text: '№ 0001', x: W - pd - g.mm(40), y: f2 + g.mm(3.5), w: g.mm(40), size: g.pt(10), weight: 700, color: P.mute, align: 'right', name: 'Дугаар' }));
    const ft = certFoot(b, g, pd, W - pd, H - pd, sc); ls.push(...ft.layers);
    const top = f2 + g.mm(5), bot = ft.top - g.mm(6); let st;
    for (const k of [1, 0.9, 0.8, 0.7]) {
      const s = sc * k;
      st = stack([P2(b.logo(W / 2, 0, W * 0.3, P.dark, { align: 'center', maxH: g.mm(14) * k }), 18 * s), G(b.fit({ text: C.k, x: pd, y: 0, w: W - pd * 2, family: g.F.h, weight: g.F.hw, upper: true, ls: 0.12, color: acc, align: 'center', name: 'Гарчиг' }, 84 * s, 34, 1), 12 * s), G(T(b, g, { text: 'олгох нь', x: pd, y: 0, w: W - pd * 2, size: Math.max(g.pt(10), 20 * s), italic: true, color: P.mute, align: 'center', name: 'Текст' }), 12 * s), G(b.fit({ text: C.h, x: pd, y: 0, w: W - pd * 2, family: g.F.serif ? g.F.h : 'Georgia', weight: 700, italic: true, color: P.ink, align: 'center', name: 'Нэр' }, 64 * s, 28, 1), 10 * s), G(b.rect(W * 0.3, 0, W * 0.4, 2, alpha(acc, 0.6), { name: 'Зураас' }), 16 * s), G(T(b, g, { text: C.s, x: W * 0.16, y: 0, w: W * 0.68, size: Math.max(g.pt(10.5), 19 * s), lh: 1.5, color: P.mute, align: 'center', name: 'Тайлбар' }), 14 * s), G(T(b, g, { text: i.name, x: pd, y: 0, w: W - pd * 2, size: g.pt(9), weight: 700, upper: true, ls: 0.1, color: alpha(solid(P.ink, '#000000'), 0.7), align: 'center', name: 'Байгууллага' }), 0)], 0);
      if (st.end <= bot - top) break;
    }
    vfit(b, st.layers, top, bot); ls.push(...st.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.ctModern = { name: 'Орчин үеийн', print: true, f(g, b) {
    const { W, H, P, C } = g;
    const bw = g.wide ? W * 0.07 : W * 0.1, pd = Math.max(g.safe + g.mm(9), 50);
    const ls = [b.rect(0, 0, bw, H, P.a1, { name: 'Тууз' }), b.rect(bw, 0, g.mm(1.6), H, P.a2, { name: 'Зураас' }), b.ell(W - H * 0.42, -H * 0.18, H * 0.6, H * 0.6, alpha(solid(P.a1, '#888888'), 0.12), { name: 'Чимэглэл' })];
    const x = bw + g.mm(1.6) + pd, w = W - x - pd, i = info(g), sc = g.wide ? 1 : 1.75;
    const lg = b.logo(x, pd, 260 * sc, P.dark, { maxH: g.mm(13) }); ls.push(...lg.layers);
    ls.push(T(b, g, { text: '№ 0001', x: W - pd - g.mm(40), y: pd, w: g.mm(40), size: g.pt(10), weight: 700, color: P.mute, align: 'right', name: 'Дугаар' }));
    const ft = certFoot(b, g, x, W - pd, H - pd, sc); ls.push(...ft.layers);
    const top = pd + lg.h + g.mm(8), bot = ft.top - g.mm(6); let st;
    for (const k of [1, 0.9, 0.8, 0.7]) {
      const s = sc * k;
      st = stack([G(T(b, g, { text: C.k, x, y: 0, w, size: Math.max(g.pt(11), 22 * s), weight: 800, upper: true, ls: 0.2, color: P.a1, name: 'Шошго' }), 12 * k), G(b.fit({ text: C.h, x, y: 0, w, family: g.F.h, weight: g.F.hw, color: P.ink, name: 'Нэр' }, 76 * s, 30, 2), 18 * k), G(T(b, g, { text: C.s, x, y: 0, w: w * 0.85, size: Math.max(g.pt(10.5), 19 * s), lh: 1.5, color: P.mute, name: 'Тайлбар' }), 14 * k), G(T(b, g, { text: i.name, x, y: 0, w, size: g.pt(9), weight: 700, upper: true, ls: 0.1, color: alpha(solid(P.ink, '#000000'), 0.7), name: 'Байгууллага' }), 0)], 0);
      if (st.end <= bot - top) break;
    }
    vfit(b, st.layers, top, bot); ls.push(...st.layers);
    return { bg: P.bg, layers: ls };
  } };

  // ---- наалт: дэвсгэр хуудсыг бүтэн дүүргэнэ (илүүдэл), огтлох хэлбэр нь тайрах шугам ----
  L.stRound = { name: 'Дугуй', print: true, f(g, b) {
    const { W, H, P, C } = g;
    const d = Math.min(W, H), x0 = (W - d) / 2, y0 = (H - d) / 2, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), ri = g.safe + g.mm(1.2);
    const ls = [b.ell(x0 + ri, y0 + ri, d - ri * 2, d - ri * 2, 'transparent', { stroke: alpha(ic, 0.7), strokeW: Math.max(3, g.mm(0.5)), name: 'Цагираг' })];
    const di = d - ri * 2 - g.mm(3), cx = W / 2, cy = H / 2, tw = di * 0.74;
    const st = stack([G(T(b, g, { text: C.k, x: cx - tw / 2, y: 0, w: tw, size: Math.max(g.pt(7.5), di * 0.07), weight: 800, upper: true, ls: 0.1, color: alpha(ic, 0.85), align: 'center', name: 'Шошго' }), di * 0.02), G(b.fit({ text: C.n, x: cx - di * 0.4, y: 0, w: di * 0.8, family: g.F.h, weight: 900, color: ic, align: 'center', lh: 1, name: 'Тэмдэг' }, di * 0.36, g.pt(14), 1), di * 0.03), G(b.fit({ text: C.h, x: cx - tw / 2, y: 0, w: tw, weight: 700, family: g.F.b, color: ic, align: 'center', name: 'Гарчиг' }, Math.max(g.pt(8), di * 0.085), g.pt(7.5), 2), 0)], 0);
    vfit(b, st.layers, cy - di * 0.38, cy + di * 0.38); ls.push(...st.layers);
    return { bg: P.a1, layers: ls };
  } };
  L.stBadge = { name: 'Тэмдэг', print: true, f(g, b) {
    const { W, H, P, C } = g;
    const d = Math.min(W, H), x0 = (W - d) / 2, y0 = (H - d) / 2, rb = g.safe + g.mm(0.8), di = d - rb * 2, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc);
    const ls = [b.ell(x0 + rb, y0 + rb, di, di, P.bg2, { name: 'Наалт' })];
    const tw = di * 0.78, cx = W / 2;
    const hd = b.fit({ text: C.h, x: cx - tw / 2, y: 0, w: tw, family: g.F.h, weight: 800, color: ic, align: 'center', upper: true, lh: 1.05, name: 'Гарчиг' }, Math.max(g.pt(8), di * 0.075), g.pt(7.5), 2);
    const rh = Math.max(di * 0.2, hd._h + g.mm(3)), ry = y0 + rb + di * 0.58;
    ls.push(b.rect(0, ry, W, rh, P.a1, { name: 'Тууз' })); hd.y = ry + (rh - hd._h) / 2; ls.push(hd);
    const top = stack([G(T(b, g, { text: C.k, x: cx - di * 0.32, y: 0, w: di * 0.64, size: Math.max(g.pt(7.5), di * 0.065), weight: 700, upper: true, ls: 0.1, color: P.mute, align: 'center', name: 'Шошго' }), di * 0.02), G(b.fit({ text: C.n, x: cx - di * 0.34, y: 0, w: di * 0.68, family: g.F.h, weight: 900, color: P.ink, align: 'center', lh: 1, name: 'Тэмдэг' }, di * 0.26, g.pt(14), 1), 0)], 0);
    vfit(b, top.layers, y0 + rb + di * 0.14, ry - g.mm(1.5)); ls.push(...top.layers);
    return { bg: P.a1, layers: ls };
  } };

  // ---- хавчуур (50×150 мм): дээд өнгөт хэсэг / зураг / уншлагын тэмдэглэл ----
  const bmM = (g) => Math.max(g.m, g.safe + g.mm(3));
  const bmFoot = (b, g, m, dk) => { // доод: лого + вэб
    const { W, H } = g, i = info(g), wt = T(b, g, { text: i.web, x: m, y: 0, w: W - m * 2, size: g.pt(7.5), color: dk ? alpha('#FFFFFF', 0.8) : g.P.mute, align: 'center', name: 'Вэб' });
    wt.y = H - m - wt._h; const lg = b.logo(W / 2, 0, W - m * 2, dk, { align: 'center', maxH: g.mm(8) }); b.shift(lg.layers, 0, wt.y - g.mm(1.5) - lg.h);
    return { layers: [...lg.layers, wt], top: wt.y - g.mm(1.5) - lg.h };
  };
  L.bmClassic = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, C } = g, m = bmM(g), bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), cw = W - m * 2, th = H * 0.44;
    const ls = [b.rect(0, 0, W, th, P.a1, { name: 'Өнгөт хэсэг' }), b.ell(-W * 0.3, th - W * 0.55, W * 0.8, W * 0.8, alpha(ic, 0.08), { name: 'Чимэглэл' })];
    const st = stack([G(T(b, g, { text: C.k, x: m, y: 0, w: cw, size: g.pt(8), weight: 800, upper: true, ls: 0.14, color: alpha(ic, 0.85), align: 'center', name: 'Шошго' }), g.mm(3)), G(b.fit({ text: C.h, x: m, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.08, color: ic, align: 'center', name: 'Гарчиг' }, g.pt(22), g.pt(11), 5, th * 0.6), 0)], 0);
    vfit(b, st.layers, m, th - g.mm(5)); ls.push(...st.layers);
    const ft = bmFoot(b, g, m, P.dark); ls.push(...ft.layers);
    const s2 = stack([G(T(b, g, { text: C.s, x: m, y: 0, w: cw, size: g.pt(10), color: P.mute, align: 'center', lh: 1.35, name: 'Текст' }), g.mm(4)), G(b.rect(W / 2 - g.mm(4), 0, g.mm(8), Math.max(3, g.mm(0.6)), P.a2, { name: 'Зураас' }), g.mm(4)), G(T(b, g, { text: C.c, x: m, y: 0, w: cw, size: g.pt(9), weight: 800, upper: true, ls: 0.1, color: P.a1, align: 'center', name: 'Уриалга' }), 0)], 0);
    vfit(b, s2.layers, th + g.mm(6), ft.top - g.mm(6)); ls.push(...s2.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bmPhoto = { name: 'Зурагтай', print: true, f(g, b) {
    const { W, H, P, C } = g, m = bmM(g), cw = W - m * 2, ph = H * 0.46;
    const ls = [b.photo(0, 0, 0, W, ph), b.rect(0, ph, W, g.mm(1.2), P.a1, { name: 'Зураас' }), b.rect(0, H - g.mm(1.6), W, g.mm(1.6), P.a1, { name: 'Зураас' })];
    const ft = bmFoot(b, g, m, P.dark); ls.push(...ft.layers);
    const st = stack([G(T(b, g, { text: C.k, x: m, y: 0, w: cw, size: g.pt(8), weight: 800, upper: true, ls: 0.14, color: P.a1, align: 'center', name: 'Шошго' }), g.mm(3)), G(b.fit({ text: C.h, x: m, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.08, color: P.ink, align: 'center', name: 'Гарчиг' }, g.pt(20), g.pt(11), 4, (ft.top - ph) * 0.45), g.mm(4)), G(T(b, g, { text: C.s, x: m, y: 0, w: cw, size: g.pt(10), color: P.mute, align: 'center', lh: 1.35, name: 'Текст' }), g.mm(3)), G(T(b, g, { text: C.c, x: m, y: 0, w: cw, size: g.pt(8.5), weight: 700, color: P.ink, align: 'center', name: 'Уриалга' }), 0)], 0);
    vfit(b, st.layers, ph + g.mm(6), ft.top - g.mm(6)); ls.push(...st.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.bmNote = { name: 'Уншлагын тэмдэглэл', print: true, f(g, b) {
    const { W, H, P, C } = g, m = bmM(g), cw = W - m * 2;
    const ls = [b.rect(0, 0, W, g.mm(2), P.a1, { name: 'Зураас' })];
    const hd = stack([G(T(b, g, { text: C.k, x: m, y: 0, w: cw, size: g.pt(8), weight: 800, upper: true, ls: 0.14, color: P.a1, align: 'center', name: 'Шошго' }), g.mm(2)), G(b.fit({ text: C.h, x: m, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.08, color: P.ink, align: 'center', name: 'Гарчиг' }, g.pt(16), g.pt(10), 3), 0)], m);
    ls.push(...hd.layers);
    const ft = bmFoot(b, g, m, P.dark); ls.push(...ft.layers);
    // бичих мөрүүд
    const fz = g.pt(8), lc = alpha(solid(P.mute, '#888888'), 0.5);
    let y = hd.end + g.mm(7);
    for (const f of ['Номын нэр', 'Зохиолч', 'Эхэлсэн', 'Дууссан', 'Үнэлгээ  ☆ ☆ ☆ ☆ ☆']) {
      if (y + g.mm(9) > ft.top - g.mm(5)) break;
      const t = T(b, g, { text: f, x: m, y, w: cw, size: fz, weight: 600, color: P.mute, name: 'Тэмдэглэлийн мөр' }); ls.push(t);
      if (!/☆/.test(f)) ls.push(b.rect(m, y + t._h + g.mm(4.5), cw, hl(g), lc, { name: 'Бичих мөр' }));
      y += t._h + g.mm(8);
    }
    const t2 = T(b, g, { text: 'Тэмдэглэл', x: m, y, w: cw, size: fz, weight: 600, color: P.mute, name: 'Тэмдэглэлийн мөр' });
    if (y + t2._h + g.mm(8) < ft.top - g.mm(5)) { ls.push(t2); for (let yy = y + t2._h + g.mm(6); yy < ft.top - g.mm(6); yy += g.mm(6)) ls.push(b.rect(m, yy, cw, hl(g), lc, { name: 'Бичих мөр' })); }
    return { bg: P.bg, layers: ls };
  } };

  // ---- хувцасны шошго / бэлгийн хаяг (оосрын нүхний доор) ----
  const gift = (C) => C.n === '♥' || /Бэлэг/.test(C.k);
  L.htClassic = { name: 'Сонгодог', print: true, f(g, b) {
    const { W, H, P, C } = g, m = g.safe + g.mm(2.5), cw = W - m * 2, i = info(g);
    const ls = [b.rect(0, H - g.mm(1.6), W, g.mm(1.6), P.a1, { name: 'Зураас' })];
    // доод хэсэг: зураасан код ба үнэ / хэмжээ (бэлгийн хаягт: Хэнд, Хэнээс)
    const bot = []; let by = H - m;
    if (gift(C)) {
      for (const f of ['Хэнээс: ', 'Хэнд: ']) { const t = T(b, g, { text: f, x: m, y: 0, w: cw, size: g.pt(8.5), weight: 600, color: P.mute, name: 'Тэмдэглэлийн мөр' }); t.y = by - t._h - g.mm(1); bot.push(t, b.rect(m + g.mm(14), by - g.mm(1.2), cw - g.mm(14), hl(g), alpha(solid(P.mute, '#888888'), 0.6), { name: 'Бичих мөр' })); by = t.y - g.mm(4); }
    } else {
      const bh = g.mm(10); bot.push(codeLayer('code128', 'ART-2026-0001', m, by - bh, cw, bh, { fill: '#000000', bg: '#FFFFFF', name: 'Зураасан код' })); by -= bh + g.mm(2.5);
      const ct = T(b, g, { text: C.c, x: m, y: 0, w: cw, size: g.pt(10), weight: 800, color: P.ink, align: 'center', name: /Үнэ/.test(C.c) ? 'Үнэ' : 'Хэмжээ' }); ct.y = by - ct._h; bot.push(ct); by = ct.y - g.mm(3);
    }
    ls.push(...bot);
    let st;
    for (const k of [1, 0.85, 0.72, 0.6]) {
      st = stack([P2(b.logo(W / 2, 0, cw * 0.8, P.dark, { align: 'center', maxH: g.mm(9) * k }), g.mm(3) * k), G(b.rect(W / 2 - g.mm(4), 0, g.mm(8), Math.max(3, g.mm(0.5)), P.a1, { name: 'Зураас' }), g.mm(3) * k), G(T(b, g, { text: C.k, x: m, y: 0, w: cw, size: g.pt(7.5), weight: 700, upper: true, ls: 0.12, color: P.mute, align: 'center', name: 'Шошго' }), g.mm(1.5) * k), G(b.fit({ text: C.h, x: m, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: g.F.up, lh: 1.06, color: P.ink, align: 'center', name: 'Гарчиг' }, g.pt(15) * k, g.pt(9), 3), g.mm(1.5) * k), G(T(b, g, { text: C.s, x: m, y: 0, w: cw, size: g.pt(9), color: P.mute, align: 'center', name: 'Текст' }), g.mm(3) * k), G(C.n ? b.fit({ text: C.n, x: m, y: 0, w: cw, family: g.F.h, weight: 900, color: P.a1, align: 'center', lh: 1, name: 'Тэмдэг' }, g.mm(12) * k, g.pt(12), 1) : null, 0)], 0);
      if (st.end <= by - m) break;
    }
    vfit(b, st.layers, m, by); ls.push(...st.layers);
    return { bg: P.bg, layers: ls };
  } };
  L.htBrand = { name: 'Брэнд', print: true, f(g, b) {
    const { W, H, P, C } = g, m = g.safe + g.mm(2.5), cw = W - m * 2, bgc = solid(P.a1, '#222222'), ic = ink(g, bgc), dk = ic === '#FFFFFF', i = info(g), fi = g.safe + g.mm(1);
    const ls = [b.rect(fi, fi, W - fi * 2, H - fi * 2, 'transparent', { stroke: alpha(ic, 0.55), strokeW: hl(g), radius: g.mm(2), name: 'Хүрээ' })];
    const wt = T(b, g, { text: i.web, x: m, y: 0, w: cw, size: g.pt(7.5), color: alpha(ic, 0.8), align: 'center', name: 'Вэб' }); wt.y = H - m - g.mm(1) - wt._h;
    const ct = T(b, g, { text: gift(C) ? 'Хэнд: ____________' : C.c, x: m, y: 0, w: cw, size: g.pt(9), weight: 700, color: ic, align: 'center', name: gift(C) ? 'Тэмдэглэлийн мөр' : 'Хэмжээ' }); ct.y = wt.y - g.mm(3) - ct._h;
    ls.push(wt, ct);
    let st;
    for (const k of [1, 0.85, 0.72, 0.6]) {
      st = stack([P2(b.logo(W / 2, 0, cw * 0.85, dk, { align: 'center', maxH: g.mm(14) * k }), g.mm(5) * k), G(C.n ? b.fit({ text: C.n, x: m, y: 0, w: cw, family: g.F.h, weight: 900, color: ic, align: 'center', lh: 1, name: 'Тэмдэг' }, g.mm(14) * k, g.pt(12), 1) : null, g.mm(3) * k), G(b.fit({ text: C.h, x: m, y: 0, w: cw, family: g.F.h, weight: g.F.hw, upper: true, ls: 0.06, lh: 1.08, color: ic, align: 'center', name: 'Гарчиг' }, g.pt(12) * k, g.pt(8), 3), g.mm(1.5) * k), G(T(b, g, { text: C.s, x: m, y: 0, w: cw, size: g.pt(8.5), color: alpha(ic, 0.85), align: 'center', name: 'Текст' }), 0)], 0);
      if (st.end <= ct.y - g.mm(4) - m - g.mm(1)) break;
    }
    vfit(b, st.layers, m + g.mm(1), ct.y - g.mm(4)); ls.push(...st.layers);
    return { bg: P.a1, layers: ls };
  } };
  return L;
}
