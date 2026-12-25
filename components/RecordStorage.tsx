import React, { useEffect, useRef, useState } from 'react';
import { exportRecords, ImportResult, importRecords, undoImport } from '../services/backup';
import { Day, formatDay, toDay } from '../services/days';
import { BackupError } from '../services/errors';
import { deleteAllRecords, savedDays } from '../services/records';

const buttonClass = 'rounded-md border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50';

const download = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // later, because the browser may still be reading it
};

const listDays = (days: Day[]) =>
  days.slice(0, 3).map(formatDay).join(', ') + (days.length > 3 ? ` 외 ${days.length - 3}일` : '');

const sentences = (...parts: (string | false)[]) => parts.filter(Boolean).join(' ');

const describe = ({ added, kept, hasInvalid }: ImportResult) => {
  if (added.length + kept.length === 0 && !hasInvalid) return '파일의 기록이 이 브라우저에 이미 모두 있습니다.';
  return sentences(
    added.length > 0 ? `${added.length}일치 기록을 가져왔습니다.` : '새로 가져온 기록이 없습니다.',
    kept.length > 0 && `${listDays(kept)}에는 이미 다른 값이 있어서 그대로 두었습니다.`,
    hasInvalid && '파일에 읽을 수 없는 값이 있어서 그 값은 뺐습니다.',
  );
};

interface Message {
  text: string;
  isError?: boolean;
  undo?: ImportResult['added']; // what the import just added, while it can still be taken back
}

/** Backup, restore and deletion of all records. Calls onChange after the stored records changed. */
export const RecordStorage: React.FC<{ onChange: () => void }> = ({ onChange }) => {
  const [message, setMessage] = useState<Message>({ text: '' });
  const fileInput = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const days = savedDays().length;

  // The first import makes the charts above appear, which can push the message off the screen.
  useEffect(() => {
    if (message.text) status.current?.scrollIntoView({ block: 'nearest' });
  }, [message]);

  const handleExport = () => {
    const backup = exportRecords();
    if (backup.days === 0) {
      setMessage({ text: '내보낼 수 있는 기록이 없습니다.', isError: true });
      return;
    }
    download(`ai-longevity-coach-${toDay(new Date())}.json`, backup.text);
    setMessage({
      text: sentences(
        `${backup.days}일치 기록을 파일로 내보냈습니다.`,
        backup.unreadable > 0 && `${backup.unreadable}일치는 손상되어 읽을 수 없어서 뺐습니다.`,
        '암호화되지 않은 건강 기록이니 안전한 곳에 보관하세요.',
      ),
    });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // otherwise choosing the same file again does nothing
    if (!file) return;
    try {
      const result = importRecords(await file.text());
      setMessage({ text: describe(result), undo: result.added });
      onChange();
    } catch (err) {
      const isExpected = err instanceof BackupError;
      if (!isExpected) console.error(err);
      setMessage({ text: isExpected ? err.message : '파일을 읽지 못했습니다. 다시 선택해주세요.', isError: true });
    }
  };

  const handleUndo = () => {
    undoImport(message.undo ?? []);
    setMessage({ text: '가져온 기록을 되돌렸습니다.' });
    onChange();
  };

  const handleDelete = () => {
    if (!window.confirm(`이 브라우저에 저장된 ${days}일치 기록을 모두 삭제할까요? 되돌릴 수 없으니 보관하려면 먼저 내보내세요.`)) return;
    deleteAllRecords();
    setMessage({ text: '기록을 모두 삭제했습니다.' });
    onChange();
  };

  return (
    <>
      <h3 className="text-lg font-semibold text-gray-700 mb-2">기록 보관</h3>
      <p className="text-sm text-gray-500">
        기록은 이 브라우저에만 있습니다. 사이트 데이터를 지우거나 Safari에서 일주일 넘게 쓰지 않으면 사라질 수 있으니 가끔 파일로 내보내 두세요.
      </p>
      <p className="mt-1 text-sm text-gray-500">
        다른 브라우저나 기기에서 그 파일을 가져오면 기록이 옮겨집니다. 빈칸만 채우고, 이미 있는 값은 바꾸지 않습니다.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {days > 0 && <button type="button" onClick={handleExport} className={buttonClass}>기록 내보내기</button>}
        <button type="button" onClick={() => fileInput.current?.click()} className={buttonClass}>기록 가져오기</button>
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={handleImport} hidden />
      </div>
      <div ref={status} className="mt-3 scroll-mb-8 text-sm">
        <p role="status" className={message.isError ? 'text-red-700' : 'text-gray-700'}>{message.text}</p>
        {message.undo && message.undo.length > 0 && (
          <button type="button" onClick={handleUndo} className="mt-1 font-medium text-emerald-700 underline">가져오기 되돌리기</button>
        )}
      </div>
      {days > 0 && (
        <button type="button" onClick={handleDelete} className="mt-3 text-sm text-red-700 underline">저장된 {days}일치 기록 모두 삭제</button>
      )}
    </>
  );
};
