'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_INPUT = path.join(ROOT, 'data', 'anki', 'collection.anki21');
const DEFAULT_OUT_JS = path.join(ROOT, 'public', 'js', 'vocab_anki.js');

function stripHtml(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}


const TOPIC_RULES = [
  ['animals', /\b(animal|animals|bird|cat|dog|fish|cow|horse|pig|sheep|chicken|duck|lion|tiger|elephant|bear|monkey|rabbit|mouse|snake|frog|insect|bee|butterfly|spider|wolf|fox|deer|whale|shark|dolphin|eagle|owl|goat|donkey|camel|pet|wildlife|creature|cattle|goat|hen|rooster|duck|goose|swan|turtle|crab|octopus|ant|mosquito|fly|worm|squirrel|giraffe|zebra|kangaroo|penguin|panda|bat|rat|horn|wing|tail|fur|feather|paw|bark|mew|zoo)\b|động vật|con vật|thú|chim|cá|chó|mèo|ngựa|bò|lợn|heo|gà|vịt|hổ|sư tử|voi|gấu|khỉ|thỏ|chuột|rắn|ếch|côn trùng|ong|bướm|nhện|sói|cáo|hươu|cá voi|cá mập|thú cưng|hoang dã/i],
  ['food', /\b(food|eat|drink|meal|breakfast|lunch|dinner|bread|rice|meat|chicken|pork|beef|egg|milk|water|tea|coffee|juice|fruit|apple|banana|orange|vegetable|tomato|potato|sugar|salt|pepper|butter|cheese|cake|soup|salad|cookie|chocolate|restaurant|cook|bake|fry|boil|taste|delicious|hungry|thirsty|dish|plate|bowl|cup|spoon|fork|knife)\b|đồ ăn|thức ăn|ăn|uống|bữa|cơm|bánh|thịt|trứng|sữa|nước|trà|cà phê|hoa quả|trái cây|rau|đường|muối|tiêu|phô mai|nấu|ngon|đói|khát/i],
  ['family', /\b(family|parent|mother|father|mom|dad|son|daughter|brother|sister|uncle|aunt|cousin|husband|wife|baby|child|children|grandmother|grandfather|grandma|grandpa|relative|marriage|wedding|marry|divorce|twin|nephew|niece)\b|gia đình|bố|mẹ|cha|má|con trai|con gái|anh|chị|em|chú|bác|cô|dì|ông|bà|vợ|chồng|họ hàng|kết hôn|đám cưới/i],
  ['health', /\b(health|healthy|sick|ill|disease|pain|hurt|doctor|nurse|hospital|clinic|medicine|pill|drug|fever|cough|cold|flu|headache|stomach|blood|heart|brain|body|arm|leg|hand|foot|eye|ear|nose|mouth|tooth|teeth|skin|bone|exercise|fitness|diet|sleep|tired|recover|injury|wound)\b|sức khỏe|bệnh|đau|ốm|bác sĩ|y tá|bệnh viện|thuốc|sốt|ho|cúm|máu|tim|não|cơ thể|tập thể dục|vết thương/i],
  ['nature', /\b(nature|tree|plant|flower|grass|leaf|leaves|forest|jungle|wood|mountain|hill|river|lake|sea|ocean|beach|island|sand|rock|stone|earth|soil|sky|sun|moon|star|planet|wind|air|fire|water|earth|environment|wild)\b|thiên nhiên|tự nhiên|cây|hoa|cỏ|lá|rừng|núi|đồi|sông|hồ|biển|đảo|cát|đá|đất|bầu trời|mặt trời|mặt trăng|ngôi sao|gió|lửa/i],
  ['weather', /\b(weather|rain|snow|wind|storm|thunder|lightning|cloud|cloudy|sunny|rainy|fog|ice|freeze|warm|hot|cold|cool|temperature|climate|season|spring|summer|autumn|fall|winter|forecast)\b|thời tiết|mưa|tuyết|bão|sấm|chớp|mây|nắng|sương mù|băng|nhiệt độ|khí hậu|mùa|xuân|hè|thu|đông/i],
  ['school', /\b(school|student|teacher|class|classroom|lesson|subject|homework|exam|test|grade|university|college|study|learn|read|write|book|notebook|pen|pencil|library|knowledge|education|degree|diploma|science|math|history|geography|physics|chemistry|biology|english)\b|trường|học sinh|sinh viên|giáo viên|lớp|bài học|môn học|bài tập|kỳ thi|kiểm tra|đại học|học|sách|vở|bút|thư viện|kiến thức|giáo dục|khoa học|toán|lịch sử|địa lý/i],
  ['home', /\b(house|home|room|bedroom|bathroom|kitchen|living|garden|door|window|wall|floor|roof|table|chair|desk|bed|sofa|lamp|clock|mirror|fridge|oven|wash|clean|furniture|apartment|flat|rent|neighbour|neighbor)\b|nhà|phòng|bếp|vườn|cửa|tường|sàn|mái|bàn|ghế|giường|đèn|tủ lạnh|nội thất|căn hộ|hàng xóm/i],
  ['work', /\b(work|job|career|office|company|business|boss|manager|staff|employee|worker|salary|wage|meeting|project|report|deadline|interview|resume|experience|skill|contract|client|customer|factory|industry|profession|professional)\b|công việc|nghề|văn phòng|công ty|kinh doanh|sếp|quản lý|nhân viên|lương|cuộc họp|dự án|báo cáo|phỏng vấn|kinh nghiệm|kỹ năng|hợp đồng|khách hàng/i],
  ['travel', /\b(travel|trip|journey|tour|tourist|vacation|holiday|hotel|airport|plane|flight|train|bus|car|ship|boat|ticket|passport|luggage|map|station|harbour|harbor|port|drive|ride|fly|visit|explore|abroad|foreign)\b|du lịch|chuyến đi|kỳ nghỉ|khách sạn|sân bay|máy bay|tàu|xe buýt|ô tô|vé|hộ chiếu|hành lý|bản đồ|nhà ga|nước ngoài/i],
  ['tech', /\b(computer|laptop|phone|mobile|internet|web|website|email|software|app|program|code|data|file|digital|online|screen|keyboard|mouse|camera|robot|machine|engine|device|electric|electronic|technology|network|system|virus)\b|máy tính|điện thoại|mạng|phần mềm|ứng dụng|dữ liệu|kỹ thuật số|màn hình|bàn phím|máy ảnh|động cơ|thiết bị|điện tử|công nghệ|hệ thống/i],
  ['sports', /\b(sport|game|play|player|team|match|win|lose|score|goal|ball|football|soccer|basketball|tennis|swim|run|race|jump|gym|stadium|champion|medal|prize|award|compete|competition)\b|thể thao|trò chơi|đội|trận đấu|thắng|thua|tỷ số|bóng đá|bóng rổ|bơi|chạy|nhảy|sân vận động|vô địch|huy chương|giải thưởng/i],
  ['feelings', /\b(feel|feeling|emotion|happy|sad|angry|mad|afraid|scared|worried|nervous|excited|bored|tired|surprised|proud|shy|lonely|love|hate|like|enjoy|hope|wish|smile|laugh|cry|mood)\b|cảm thấy|cảm xúc|vui|buồn|tức giận|sợ|lo lắng|hồi hộp|chán|ngạc nhiên|tự hào|cô đơn|yêu|ghét|hy vọng|cười|khóc/i],
  ['city', /\b(city|town|village|street|road|avenue|bridge|building|tower|shop|store|market|supermarket|mall|bank|post|police|park|museum|theater|cinema|restaurant|cafe|pub|traffic|crowd|crowded|capital)\b|thành phố|thị trấn|làng|đường|phố|cầu|tòa nhà|cửa hàng|chợ|siêu thị|ngân hàng|công viên|bảo tàng|rạp|giao thông|đông đúc|thủ đô/i],
];

function classifyTopic(word, vi, def, ex) {
  const hay = `${word} ${vi} ${def} ${ex}`;
  for (const [topic, regex] of TOPIC_RULES) {
    if (regex.test(hay)) return topic;
  }
  return 'general';
}

function mapPos(rawPos) {
  const first = String(rawPos || '').split(/[,;/]/)[0].trim().toLowerCase().replace(/\.$/, '');
  if (!first) return 'n';
  if (first === 'n' || first === 'noun') return 'n';
  if (first === 'v' || first === 'verb' || first === 'modal verb') return 'v';
  if (first === 'adj' || first.startsWith('adjective')) return 'adj';
  if (first === 'adv' || first === 'adverb') return 'adv';
  if (first === 'pronoun') return 'pronoun';
  if (first === 'preposition' || first === 'prep') return 'preposition';
  if (first === 'determiner') return 'determiner';
  if (first === 'conjunction') return 'conjunction';
  if (first === 'exclamation' || first === 'interjection') return 'interjection';
  if (first === 'number') return 'n';
  return 'n';
}

function normalizeCefr(rawCefr, tags) {
  const direct = String(rawCefr || '').trim().toUpperCase();
  if (/^(A1|A2|B1|B2|C1|C2)$/.test(direct)) return direct;
  const tagMatch = String(tags || '').toUpperCase().match(/\b(A1|A2|B1|B2|C1|C2)\b/);
  return tagMatch ? tagMatch[1] : 'A2';
}

function readAnkiNotes(ankiPath) {
  // Prefer Node's built-in node:sqlite (Node >= 22.5), fall back to python3 sqlite3 on older Node.
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(ankiPath, { readOnly: true });
    try {
      const col = db.prepare('SELECT models FROM col LIMIT 1').get();
      const models = col && col.models ? JSON.parse(col.models) : {};
      const notes = db.prepare('SELECT id, mid, tags, flds FROM notes').all();
      return { models, notes };
    } finally {
      db.close();
    }
  } catch (err) {
    if (err && err.code !== 'ERR_UNKNOWN_BUILTIN_MODULE') throw err;
    const py = `
import sqlite3, json, sys
con = sqlite3.connect(sys.argv[1])
cur = con.cursor()
cur.execute("SELECT models FROM col LIMIT 1")
row = cur.fetchone()
models = json.loads(row[0]) if row and row[0] else {}
cur.execute("SELECT id, mid, tags, flds FROM notes")
notes = [{"id": r[0], "mid": str(r[1]), "tags": r[2], "flds": r[3]} for r in cur.fetchall()]
con.close()
print(json.dumps({"models": models, "notes": notes}, ensure_ascii=False))
`;
    const out = execFileSync('python3', ['-c', py, ankiPath], { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
    return JSON.parse(out);
  }
}

function parseAnkiCollection(ankiPath) {
  const { models, notes } = readAnkiNotes(ankiPath);
  const entries = [];
  const seenWords = new Set();

  for (const note of notes) {
    const parts = String(note.flds || '').split('\x1f');
    const model = models[String(note.mid)] || {};
    const fieldNames = Array.isArray(model.flds) ? model.flds.map((f) => String(f.name || '').trim()) : [];

    const byName = (name, fallbackIdx) => {
      const idx = fieldNames.indexOf(name);
      if (idx >= 0 && idx < parts.length) return parts[idx];
      return fallbackIdx != null && fallbackIdx < parts.length ? parts[fallbackIdx] : '';
    };

    const word = stripHtml(byName('Từ vựng', 0)).toLowerCase();
    const ipa = stripHtml(byName('IPA', 1)).replace(/^\/|\/$/g, '');
    const rawPos = stripHtml(byName('Từ loại', 2));
    const vi = stripHtml(byName('Nghĩa Tiếng Việt', 3) || byName('Back', 1));
    const def = stripHtml(byName('Nghĩa Tiếng Anh', 4));
    const ex = stripHtml(byName('Ví dụ 1', 5));
    const exVi = stripHtml(byName('Nghĩa Ví dụ 1', 6));
    const rawCefr = stripHtml(byName('Classify', 9));

    if (!word || !vi || !/^[a-z][a-z\s'-]*$/i.test(word)) continue;
    if (seenWords.has(word)) continue;
    seenWords.add(word);

    entries.push({
      w: word,
      vi,
      t: classifyTopic(word, vi, def, ex),
      pos: mapPos(rawPos),
      lv: normalizeCefr(rawCefr, note.tags),
      ipa,
      def: def || vi,
      ex: ex || '',
      exVi: exVi || '',
    });
  }
  return entries;
}

function writeJsBundle(entries, outPath) {
  const header = `// Auto-generated from Anki collection by scripts/import-anki.js.
// Merges non-duplicate entries into window.VOCAB and window.VOCAB_BY_ID.
(function () {
  const ANKI = ${JSON.stringify(entries)};
  const V = window.VOCAB || (window.VOCAB = []);
  const BY_ID = window.VOCAB_BY_ID || (window.VOCAB_BY_ID = {});
  const existingWords = new Set(V.map((e) => String(e.w || "").toLowerCase()));
  let idx = V.length;
  let added = 0;
  for (const raw of ANKI) {
    const key = String(raw.w || "").toLowerCase();
    const id = key.replace(/\\s+/g, "_");
    if (!key || existingWords.has(key) || BY_ID[id]) continue;
    const entry = Object.assign({ t: "anki", id, i: idx++, alt: [] }, raw);
    V.push(entry);
    BY_ID[id] = entry;
    existingWords.add(key);
    added++;
  }
  window.TOPICS = Object.assign(window.TOPICS || {}, {
    anki: "Anki (Oxford 3000)", general: "Tổng hợp", animals: "Động vật", food: "Ẩm thực",
    family: "Gia đình", health: "Sức khỏe", nature: "Thiên nhiên", weather: "Thời tiết",
    school: "Trường học", home: "Nhà cửa", work: "Công việc", travel: "Du lịch",
    tech: "Công nghệ", sports: "Thể thao", feelings: "Cảm xúc", city: "Thành phố",
  });
  window.POS_VI = Object.assign(window.POS_VI || {}, {
    n: "danh từ", v: "động từ", adj: "tính từ", adv: "trạng từ", pronoun: "đại từ",
    preposition: "giới từ", determiner: "từ hạn định", conjunction: "liên từ",
    interjection: "thán từ", phrase: "cụm từ", "phrasal verb": "cụm động từ",
  });
  window.VOCAB_ANKI_COUNT = added;
})();
`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, header, 'utf8');
  return entries.length;
}

function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || m[1].startsWith('#')) continue;
    let value = m[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (process.env[m[1]] == null) process.env[m[1]] = value;
  }
}

async function importToPostgres(entries) {
  const { Pool } = require('pg');
  loadEnv();
  const pool = new Pool({
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'word_ninja',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    ssl: String(process.env.PGSSL || 'false').toLowerCase() === 'true' ? { rejectUnauthorized: true } : false,
  });
  try {
    await pool.query(fs.readFileSync(path.join(ROOT, 'server', 'schema.sql'), 'utf8'));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("DELETE FROM public.wn_vocab WHERE source <> 'anki'");
      let upserted = 0;
      for (const e of entries) {
        const wordKey = e.w.toLowerCase();
        const id = wordKey.replace(/\s+/g, '_');
        await client.query(
          `INSERT INTO public.wn_vocab (
            id, word, word_key, meaning_vi, definition_en, example_en, example_vi,
            ipa, pos, cefr_level, cefr_source, topic, is_common, battle_ready,
            needs_manual_review, alt_answers, source, dictionary_word, updated_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'anki','anki',TRUE,TRUE,FALSE,'[]'::jsonb,'anki',$2,NOW())
          ON CONFLICT (id) DO UPDATE SET
            meaning_vi = EXCLUDED.meaning_vi,
            definition_en = EXCLUDED.definition_en,
            example_en = EXCLUDED.example_en,
            example_vi = EXCLUDED.example_vi,
            ipa = EXCLUDED.ipa,
            pos = EXCLUDED.pos,
            cefr_level = EXCLUDED.cefr_level,
            battle_ready = TRUE,
            needs_manual_review = FALSE,
            updated_at = NOW()`,
          [id, e.w, wordKey, e.vi, e.def, e.ex, e.exVi, e.ipa, e.pos, e.lv]
        );
        upserted++;
      }
      await client.query('COMMIT');
      return upserted;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const inputPath = args.find((a) => !a.startsWith('--'));
  const absInput = inputPath ? path.resolve(process.cwd(), inputPath) : DEFAULT_INPUT;
  if (!fs.existsSync(absInput)) {
    console.error('File not found:', absInput);
    process.exit(1);
  }
  const outIdx = args.indexOf('--out-js');
  const outJs = outIdx >= 0 && args[outIdx + 1] ? path.resolve(process.cwd(), args[outIdx + 1]) : DEFAULT_OUT_JS;
  const writeDb = args.includes('--db');

  const entries = parseAnkiCollection(absInput);
  writeJsBundle(entries, outJs);
  console.log(`Imported ${entries.length} Anki words into ${path.relative(ROOT, outJs)}`);

  if (writeDb) {
    const count = await importToPostgres(entries);
    console.log(`Upserted ${count} Anki words into PostgreSQL wn_vocab`);
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err && err.stack ? err.stack : err);
    process.exit(1);
  });
}

module.exports = { parseAnkiCollection, writeJsBundle, stripHtml, mapPos, normalizeCefr };
