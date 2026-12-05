import { useState } from 'react';
import Modal from './Modal';
import TouchButton from './TouchButton';

export default function StaffCallButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchButton variant="secondary" className="px-3 text-sm" onClick={() => setOpen(true)}>
        관리자 호출
      </TouchButton>
      <Modal
        open={open}
        title="관리자 호출"
        width={440}
        onClose={() => setOpen(false)}
        footer={<TouchButton onClick={() => setOpen(false)}>확인</TouchButton>}
      >
        직원을 호출하였습니다.
      </Modal>
    </>
  );
}
