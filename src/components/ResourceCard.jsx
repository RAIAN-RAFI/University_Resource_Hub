import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { canManageContent } from '../utils/roles';
import { getAverageRating } from '../utils/interactions';
import LikeButton from './LikeButton';
import { IconBookmark, IconDownload, IconEye, IconMessage } from './Icons';

function ResourceCard({ resource, onDelete, onBookmarkClick }) {
  const navigate = useNavigate();
  const { user, userProfile, bookmarksMap } = useAuth();

  const ratingCount = Number(resource.ratingCount || 0);
  const avgRating = ratingCount > 0 ? getAverageRating(resource).toFixed(1) : null;
  const uploaderName = resource.uploadedBy || 'Student';
  const isBookmarked = Boolean(bookmarksMap[resource.id]);
  const canDelete = canManageContent(userProfile, user?.uid, resource);

  const handleBookmarkPress = (e) => {
    e.stopPropagation();
    if (!user) return navigate('/login');
    if (onBookmarkClick) onBookmarkClick(resource);
  };

  return (
    <article className="modern-resource-card">
      <div className="resource-card-top">
        <div className="resource-badge-group">
          <span className="resource-type-badge">{resource.type || resource.resourceType || 'Resource'}</span>
        </div>

        <div className="resource-card-top-right">
          {avgRating && <span className="resource-rating">★ {avgRating}</span>}
          <LikeButton
            collectionName="resources"
            item={resource}
            link={`/resource/${resource.id}`}
            variant="pill"
            stopPropagation
          />
          <button
            type="button"
            className={`bookmark-icon-btn ${isBookmarked ? 'saved' : ''}`}
            onClick={handleBookmarkPress}
            title={isBookmarked ? 'Saved in Favorites' : 'Save to Favorites'}
          >
            <IconBookmark size={14} filled={isBookmarked} />
          </button>
        </div>
      </div>

      <div className="resource-card-content">
        <h3 className="card-title">
          <Link to={`/resource/${resource.id}`} className="card-title-link">
            {resource.title || 'Untitled resource'}
          </Link>
        </h3>

        {resource.description && (
          <p className="card-desc-excerpt">{resource.description}</p>
        )}

        <div className="resource-card-meta">
          <div>
            <span>🏛️ {resource.faculty || 'Faculty not specified'}</span>
          </div>
          <div>
            <span>
              📂 {resource.department || 'Department not specified'}
              {resource.studyYearLabel ? ` · ${resource.studyYearLabel}` : ''}
              {resource.semesterLabel ? ` · ${resource.semesterLabel}` : ''}
            </span>
          </div>
        </div>

        <div className="resource-engagement-row">
          <span title="Views"><IconEye size={13} /> {Number(resource.viewCount || 0)}</span>
          <span title="Downloads"><IconDownload size={13} /> {Number(resource.downloadCount || 0)}</span>
          <span title="Comments"><IconMessage size={13} /> {Number(resource.commentCount || 0)}</span>
          <span title="Bookmarks"><IconBookmark size={13} /> {Number(resource.bookmarkCount || 0)}</span>
        </div>
      </div>

      <div className="resource-card-footer">
        <div className="modern-uploader">
          <span className="uploader-avatar">{uploaderName.charAt(0).toUpperCase()}</span>
          <div>
            <small>SHARED BY</small>
            {resource.ownerId ? (
              <Link to={`/profile/${resource.ownerId}`}>{uploaderName}</Link>
            ) : (
              <strong>{uploaderName}</strong>
            )}
          </div>
        </div>

        <div className="modern-card-actions">
          <button
            type="button"
            className="btn-primary resource-view-button"
            onClick={() => navigate(`/resource/${resource.id}`)}
          >
            Open →
          </button>
          {canDelete && onDelete && (
            <button
              type="button"
              className="btn-danger-outline btn-sm"
              onClick={() => onDelete(resource)}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default ResourceCard;
