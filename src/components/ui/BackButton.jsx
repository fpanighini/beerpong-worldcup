import { useNavigate } from 'react-router-dom';

export default function BackButton({ to, label }) {
  const navigate = useNavigate();

  const handleClick = () => {
    if (to) {
      navigate(to);
    } else {
      navigate(-1);
    }
  };

  return (
    <button className="back-button" onClick={handleClick}>
      <span className="back-arrow">&larr;</span>
      <span>{label || 'Back'}</span>
    </button>
  );
}
