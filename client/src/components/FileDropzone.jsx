import { useState, useRef } from 'react';
import { motion } from 'framer-motion';

export default function FileDropzone({ onFileSelect, accept = '.pdf,.doc,.docx,.txt', disabled }) {
  const [active, setActive] = useState(false);
  const [fileName, setFileName] = useState('');
  const inputRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    setFileName(file.name);
    onFileSelect(file);
  };

  return (
    <div
      className={`dropzone ${active ? 'active' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setActive(true); }}
      onDragLeave={() => setActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setActive(false);
        handleFile(e.dataTransfer.files[0]);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        onChange={(e) => handleFile(e.target.files[0])}
      />
      <motion.div animate={{ scale: active ? 1.02 : 1 }} transition={{ duration: 0.2 }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📄</div>
        <p style={{ fontWeight: 600, marginBottom: '0.35rem' }}>
          {fileName || 'Drop resume here or click to browse'}
        </p>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          PDF, DOC, DOCX, TXT — max 5MB
        </p>
      </motion.div>
    </div>
  );
}
