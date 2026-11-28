// File-type icon chosen from the file name's extension. Outlined page with a
// folded corner and a bold label, in the style of the Figma file lists
// (red PDF badge, outlined JSX page, blue SQL). Unknown extensions get a
// neutral page with the extension text, never a wrong type.
import pdfIcon from '../assets/pdf-acrobat.png';

const GROUPS = [
  { c: '#1F2937', t: ['jsx', 'tsx', 'js', 'mjs', 'ts', 'py', 'java', 'html', 'css', 'json', 'php', 'c', 'cpp', 'cs', 'go', 'rb', 'sh', 'vue', 'xml', 'yml', 'yaml'] },
  { c: '#1677E5', t: ['sql', 'db'] },
  { c: '#2563EB', t: ['doc', 'docx', 'rtf', 'odt'] },
  { c: '#16A34A', t: ['xls', 'xlsx', 'csv', 'ods'] },
  { c: '#EA580C', t: ['ppt', 'pptx', 'key'] },
  { c: '#7C3AED', t: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'heic', 'fig'], label: 'IMG' },
  { c: '#D97706', t: ['zip', 'rar', '7z', 'tar', 'gz'], label: 'ZIP' },
  { c: '#DB2777', t: ['mp4', 'mov', 'avi', 'mkv', 'webm'], label: 'VID' },
  { c: '#0891B2', t: ['mp3', 'wav', 'm4a', 'ogg'], label: 'AUD' },
  { c: '#475569', t: ['txt', 'log'], label: 'TXT' },
  { c: '#475569', t: ['md', 'markdown'], label: 'MD' },
];

export function fileExt(name) {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || '').trim());
  return m ? m[1].toLowerCase() : '';
}

export default function FileIcon({ name, size = 34, className = '' }) {
  const ext = fileExt(name);
  if (ext === 'pdf') return <img className={className} style={{ width: size, height: size * 1.17, objectFit: 'contain' }} src={pdfIcon} alt="PDF" />;
  const g = GROUPS.find((x) => x.t.includes(ext));
  const color = g?.c ?? '#6B7280';
  const label = (g?.label ?? (ext ? ext.toUpperCase() : 'FILE')).slice(0, 4);
  const fs = label.length > 3 ? 8.5 : 10;
  return (
    <svg className={className} width={size} height={size * 1.17} viewBox="0 0 34 40" role="img" aria-label={`${ext ? ext.toUpperCase() : 'File'} file`} style={{ flex: 'none' }}>
      <path d="M3 2.5h18l10 10V37.5H3z" fill="#fff" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <path d="M21 2.5v10h10" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <text x="17" y="31" textAnchor="middle" fontSize={fs} fontWeight="800" fill={color} fontFamily="Inter, Arial, sans-serif">{label}</text>
    </svg>
  );
}
