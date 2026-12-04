import Modal from '@/components/common/Modal';
import TouchButton from '@/components/common/TouchButton';

export default function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  return (
    <Modal
      open={!!src}
      title="확대 보기"
      onClose={onClose}
      width={1100}
      footer={
        <TouchButton variant="secondary" onClick={onClose}>
          닫기
        </TouchButton>
      }
    >
      {src && (
        <img
          src={src}
          alt="확대된 시안"
          className="max-w-full max-h-[65dvh] mx-auto object-contain"
        />
      )}
    </Modal>
  );
}
