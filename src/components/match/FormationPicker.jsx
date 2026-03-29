import { getAvailableFormations } from '../../utils/cupLayout';
import Modal from '../ui/Modal';

export default function FormationPicker({ remainingCups, onSelect, onClose }) {
  const formations = getAvailableFormations(remainingCups);

  if (formations.length === 0) {
    return (
      <Modal onClose={onClose} title="Re-rack">
        <p className="empty-state">No formations available for {remainingCups} cups.</p>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} title="Select Formation">
      <div className="formation-list">
        {formations.map((f) => (
          <button
            key={f.key}
            className="formation-option"
            onClick={() => { onSelect(f.key); onClose(); }}
          >
            <span className="formation-name">{f.name}</span>
            <span className="formation-cups">{f.cups} cups</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
