// Language selector from the Language overlay frame (English / Arabic / France).
// Only English is implemented, so it is the only choice offered (no fake Arabic or French).
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Dropdown from './Dropdown';

export default function LanguageMenu({ buttonClass = 'filter-btn' }) {
  const [note, setNote] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <Dropdown label="English" items={['English']} buttonClass={buttonClass}
        icon={<ChevronDown size={14} />} onPick={() => setNote(false)} />
      {note && <span className="muted" style={{ fontSize: 12 }}>Only English is available in this build.</span>}
    </span>
  );
}
