// Language selector from the Language overlay frame (English / Arabic / France).
// Only English is implemented. Picking another language says so honestly
// instead of pretending a translation exists.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Dropdown from './Dropdown';

export default function LanguageMenu({ buttonClass = 'filter-btn' }) {
  const [note, setNote] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <Dropdown label="English" items={['English', 'Arabic', 'France']} buttonClass={buttonClass}
        icon={<ChevronDown size={14} />} onPick={(l) => setNote(l !== 'English')} />
      {note && <span className="muted" style={{ fontSize: 12 }}>Only English is available in this build.</span>}
    </span>
  );
}
