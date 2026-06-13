'use client';
import { useEffect, useState } from 'react';

let _showFn: ((msg: string) => void) | null = null;
export function showToast(msg: string) { _showFn?.(msg); }

export default function Toast() {
  const [msg, setMsg] = useState('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    _showFn = (m: string) => {
      setMsg(m);
      setVisible(true);
      setTimeout(() => setVisible(false), 2200);
    };
    return () => { _showFn = null; };
  }, []);

  return (
    <div className={`toast${visible ? ' show' : ''}`}>{msg}</div>
  );
}
