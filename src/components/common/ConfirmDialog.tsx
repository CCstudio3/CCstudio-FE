import Modal from './Modal';
import TouchButton from './TouchButton';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = '확인',
  cancelLabel = '취소',
  tone = 'primary',
  onConfirm,
  onCancel,
  busy = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={busy ? undefined : onCancel}
      footer={
        <>
          <TouchButton variant="secondary" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </TouchButton>
          <TouchButton variant={tone} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </TouchButton>
        </>
      }
    >
      {message}
    </Modal>
  );
}
