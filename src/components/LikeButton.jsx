import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLike } from '../utils/useLike';
import { IconHeart } from './Icons';

/**
 * One like button used everywhere (cards, detail pages, lists).
 *  variant="pill"  -> ♥ 12            (cards)
 *  variant="full"  -> ♥ Like (12)     (detail pages)
 *  variant="icon"  -> ♥               (compact toolbars)
 */
function LikeButton({ collectionName, item, link, variant = 'pill', size, stopPropagation = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { liked, count, toggle, pending, error } = useLike({ collectionName, item, link });

  const handleClick = (e) => {
    if (stopPropagation) e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    toggle();
  };

  const iconSize = size || (variant === 'full' ? 14 : 13);

  return (
    <>
      <button
        type="button"
        className={`like-pill-btn ${liked ? 'liked' : ''}`}
        onClick={handleClick}
        aria-pressed={liked}
        aria-label={liked ? 'Unlike' : 'Like'}
        title={user ? (liked ? 'Remove your like' : 'Like this') : 'Sign in to like'}
        disabled={pending}
      >
        <IconHeart size={iconSize} filled={liked} />
        {variant === 'full' && <> Like ({count})</>}
        {variant === 'pill' && <> {count}</>}
      </button>
      {error && (
        <span role="alert" className="like-error-text">
          {error}
        </span>
      )}
    </>
  );
}

export default LikeButton;
