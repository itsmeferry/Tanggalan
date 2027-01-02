import React, { useMemo, useRef, useState } from 'react';
import { CalendarPlus, Check, Plus } from 'lucide-react';
import { triggerHaptic } from '../lib/haptics';
import { smartParseEventText } from '../lib/smartParse';

interface BottomQuickBarProps {
  /** Label tanggal terpilih untuk placeholder, mis. "1 Jan". */
  dateLabel: string;
  selectedDate?: Date;
  hapticsEnabled: boolean;
  editorOpen: boolean;
  onQuickAdd: (text: string) => void;
  onToggleEditor: () => void;
}

const CHIPS = ['19.30', 'Balai RT', 'Ingatkan 15 mnt'];

/**
 * Menu bawah pola preview ACC: pill tambah cepat yang morph membuka chips
 * + tombol simpan berputar saat fokus/mengetik, dan tombol + lingkaran
 * terpisah yang berputar 135° menjadi × saat editor terbuka.
 */
export const BottomQuickBar: React.FC<BottomQuickBarProps> = ({
  dateLabel,
  selectedDate,
  hapticsEnabled,
  editorOpen,
  onQuickAdd,
  onToggleEditor,
}) => {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const open = focused || text.trim().length > 0;

  const smartPreview = useMemo(() => {
    if (!open || text.trim().length < 4) return null;
    const parsed = smartParseEventText(text, selectedDate);
    return parsed?.hasSignal ? parsed : null;
  }, [open, text, selectedDate]);

  const submit = () => {
    const value = text.trim();
    if (!value) {
      inputRef.current?.focus();
      return;
    }
    triggerHaptic('confirm', hapticsEnabled);
    onQuickAdd(value);
    setText('');
    inputRef.current?.blur();
  };

  return (
    <div className={`t-bottom-bar${editorOpen ? ' is-editor-open' : ''}`}>
      <div className={`t-quick-pill${open ? ' is-open' : ''}`}>
        {smartPreview && (
          <div className="t-quick-smart" aria-live="polite">
            <CalendarPlus size={12} aria-hidden="true" />
            <span>{smartPreview.summary}</span>
          </div>
        )}
        <div className="t-quick-row">
          <input
            ref={inputRef}
            type="text"
            value={text}
            placeholder={`Tambah acara pada ${dateLabel}…`}
            aria-label={`Tambah acara pada ${dateLabel}`}
            enterKeyHint="done"
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />
          <button
            type="button"
            className="t-quick-send"
            aria-label="Simpan acara cepat"
            tabIndex={open ? 0 : -1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
          >
            <Check size={20} strokeWidth={3} aria-hidden="true" />
          </button>
        </div>
        <div className="t-quick-chips" aria-hidden={!open}>
          {CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              tabIndex={open ? 0 : -1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                triggerHaptic('tick', hapticsEnabled);
                setText((prev) => (prev.trim() ? `${prev.trim()} ${chip}` : chip));
                inputRef.current?.focus();
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className={`t-card-fab${editorOpen ? ' is-open' : ''}`}
        aria-label={editorOpen ? 'Tutup editor acara' : 'Tambah acara'}
        aria-expanded={editorOpen}
        onClick={onToggleEditor}
      >
        <Plus size={27} strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  );
};
