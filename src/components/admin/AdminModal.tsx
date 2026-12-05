import { useEffect, useRef, useState } from 'react';
import Modal from '@/components/common/Modal';
import TouchButton from '@/components/common/TouchButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import * as adminApi from '@/api/admin';
import { ApiError, setAdminToken } from '@/api/client';
import { errorMessage } from '@/types/errorCodes';
import { useSessionStore } from '@/store/session';
import { toast } from '@/store/toast';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
}

type Step = 'password' | 'actions';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'];

/**
 * 비밀번호 비교는 서버(POST /admin/auth)에서만 한다.
 * 프론트에서 비교하면 개발자도구로 그대로 보인다.
 */
export default function AdminModal({ open, onClose }: AdminModalProps) {
  const [step, setStep] = useState<Step>('password');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const running = useRef(false);
  useEffect(() => () => setAdminToken(null), []);

  const snapshot = useSessionStore((s) => s.snapshot);
  const refresh = useSessionStore((s) => s.refresh);
  const replaceSession = useSessionStore((s) => s.replaceSession);

  const close = () => {
    setStep('password');
    setPassword('');
    setConfirmReset(false);
    setAdminToken(null);
    onClose();
  };

  const press = (key: string) => {
    if (key === 'clear') return setPassword('');
    if (key === 'back') return setPassword((v) => v.slice(0, -1));
    if (password.length < 8) setPassword((v) => v + key);
  };

  const submit = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await adminApi.auth(password);
      setStep('actions');
      setPassword('');
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : '인증에 실패했어요.');
      setPassword('');
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const grant = async (kind: 'draft' | 'blueprint') => {
    if (!snapshot || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await adminApi.grant(snapshot.sessionId, { kind, amount: 1 });
      await refresh();
      toast.success(
        kind === 'draft' ? '임시 최종본 기회를 1회 추가했어요.' : '설계도 기회를 1회 추가했어요.',
      );
      close();
    } catch (error) {
      toast.error(errorMessage(error));
      if (error instanceof ApiError && error.code === 'ADMIN_UNAUTHORIZED') close();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!snapshot || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const { sessionId } = await adminApi.resetSession(snapshot.sessionId);
      await replaceSession(sessionId);
      toast.success('초기화했어요.', 1500);
      setConfirmReset(false);
      close();
    } catch (error) {
      toast.error(errorMessage(error));
      if (error instanceof ApiError && error.code === 'ADMIN_UNAUTHORIZED') close();
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <Modal open={open} title="관리자" onClose={busy ? undefined : close} width={420}>
        {step === 'password' ? (
          <div>
            <div className="h-14 rounded-xl border border-line bg-surface-deep grid place-items-center tracking-[0.5em] text-2xl">
              {'•'.repeat(password.length) || (
                <span className="text-ink-soft text-base tracking-normal">비밀번호</span>
              )}
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {KEYS.map((key) => (
                <TouchButton
                  key={key}
                  variant="secondary"
                  className="h-14 text-xl"
                  onClick={() => press(key)}
                  disabled={busy}
                >
                  {key === 'clear' ? 'C' : key === 'back' ? '←' : key}
                </TouchButton>
              ))}
            </div>
            <TouchButton block className="mt-4 h-14" disabled={busy || !password} onClick={submit}>
              확인
            </TouchButton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <TouchButton
              variant="secondary"
              className="h-14"
              disabled={busy}
              onClick={() => grant('draft')}
            >
              임시 최종본 +1
            </TouchButton>
            <TouchButton
              variant="secondary"
              className="h-14"
              disabled={busy}
              onClick={() => grant('blueprint')}
            >
              설계도 +1
            </TouchButton>
            <TouchButton
              variant="danger"
              className="h-14"
              disabled={busy}
              onClick={() => setConfirmReset(true)}
            >
              전체 초기화
            </TouchButton>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={open && confirmReset}
        busy={busy}
        tone="danger"
        title="전체 초기화"
        message="입력값, 시안, 설계도, 업로드한 사진이 모두 삭제됩니다. 되돌릴 수 없어요."
        confirmLabel="초기화"
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </>
  );
}
