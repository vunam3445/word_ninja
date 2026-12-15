'use strict';

function mapDatabaseVocabularyRow(row) {
  return {
    id: row.id,
    w: row.word,
    word_key: row.word_key,
    vi: row.meaning_vi,
    def: row.definition_en || row.meaning_vi,
    ex: row.example_en || '',
    exVi: row.example_vi || '',
    ipa: row.ipa || '',
    pos: row.pos || 'n',
    lv: row.cefr_level || 'A2',
    t: row.topic || 'anki',
    isCommon: !!row.is_common,
    ready: !!row.battle_ready,
    alt: Array.isArray(row.alt_answers) ? row.alt_answers : [],
    source: row.source || 'anki',
    meaningsVi: Array.isArray(row.dictionary_meanings_vi) ? row.dictionary_meanings_vi : [],
  };
}

const PLAYABLE_VOCAB_SQL = `
  SELECT id,word,word_key,meaning_vi,definition_en,example_en,example_vi,ipa,pos,cefr_level,topic,
         is_common,battle_ready,alt_answers,source,dictionary_meanings_vi
  FROM public.wn_vocab
  WHERE battle_ready=TRUE AND needs_manual_review=FALSE AND meaning_vi<>''
    AND source='anki'
  ORDER BY cefr_level, word_key
`;

function toGameVocabulary(rows) {
  return rows.map(mapDatabaseVocabularyRow);
}

module.exports = { PLAYABLE_VOCAB_SQL, toGameVocabulary, mapDatabaseVocabularyRow };
