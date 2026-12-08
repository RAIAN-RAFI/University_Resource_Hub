import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { addDoc, collection, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_RESOURCE_TYPES,
  DIFFICULTY_LEVELS,
  GENERAL_RESOURCE_TYPES,
  LANGUAGES,
  STUDY_YEARS,
  findFaculty,
  getSemestersForYear,
} from '../data/academics';
import {
  RESOURCE_FILE_RULES,
  validateExternalUrl,
  validateResourceFile,
} from '../utils/fileValidation';
import { IconAlert, IconCheck, IconUpload } from '../components/Icons';

const CLOUD_NAME = 'bsgod5be';
const UPLOAD_PRESET = 'resource_hub_uploads';

function Upload() {
  const {
    user,
    userProfile,
    isSuspended,
    facultiesList,
    generalTopicsList,
    researchFieldsList,
    platformSettings,
  } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialArea = searchParams.get('area');
  const [area, setArea] = useState(
    initialArea === 'general' || initialArea === 'research' ? initialArea : 'academic'
  );

  // Common fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [language, setLanguage] = useState('English');

  // Academic fields (NO course, NO instructor)
  const [facultyName, setFacultyName] = useState(userProfile?.faculty || '');
  const [departmentName, setDepartmentName] = useState(userProfile?.department || '');
  const [studyYear, setStudyYear] = useState('year-1');
  const [semesterId, setSemesterId] = useState('semester-1');
  const [academicType, setAcademicType] = useState('PDF');

  // General fields
  const [topicId, setTopicId] = useState(generalTopicsList[0]?.id || 'programming');
  const [subtopic, setSubtopic] = useState('');
  const [generalType, setGeneralType] = useState('PDF');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [relatedWebsite, setRelatedWebsite] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // Research Paper fields
  const [researchField, setResearchField] = useState(researchFieldsList[0]?.name || 'Computer Science');
  const [researchTopic, setResearchTopic] = useState('');
  const [authors, setAuthors] = useState('');
  const [publicationYear, setPublicationYear] = useState('');
  const [journalName, setJournalName] = useState('');
  const [conferenceName, setConferenceName] = useState('');
  const [doi, setDoi] = useState('');
  const [publisher, setPublisher] = useState('');
  const [methodology, setMethodology] = useState('');
  const [citationInfo, setCitationInfo] = useState('');

  // File / Link
  const [mode, setMode] = useState('file');
  const [file, setFile] = useState(null);
  const [fileMeta, setFileMeta] = useState(null);
  const [externalLink, setExternalLink] = useState('');

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [validationError, setValidationError] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  const [existingAcademic, setExistingAcademic] = useState([]);
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'resources'), (s) => {
      setExistingAcademic(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    return () => unsub();
  }, []);

  const maxMb = Number(platformSettings?.maxFileSizeMb || 9);
  const activeTypeForValidation =
    area === 'research' ? 'PDF' : area === 'general' ? generalType : academicType;
  const activeRule = RESOURCE_FILE_RULES[activeTypeForValidation] || RESOURCE_FILE_RULES.PDF;
  const isLinkOnly = Boolean(activeRule.linkOnly);

  const facultyObj = findFaculty(facultyName, facultiesList);
  const departments = facultyObj?.departments || [];
  const deptObj = departments.find((d) => d.name === departmentName);
  const yearObj = STUDY_YEARS.find((y) => y.id === studyYear);
  const semesters = getSemestersForYear(studyYear);
  const semObj = semesters.find((s) => s.id === semesterId);

  const selectedTopicObj = generalTopicsList.find((t) => t.id === topicId);
  const selectedFieldObj = researchFieldsList.find((f) => f.name === researchField);

  const runFileValidation = async (candidate, targetType) => {
    if (!candidate) {
      setFile(null);
      setFileMeta(null);
      setValidationError(null);
      return false;
    }
    const res = await validateResourceFile(candidate, targetType, maxMb);
    if (!res.valid) {
      setFile(null);
      setFileMeta(null);
      setValidationError({ title: res.title, message: res.message });
      return false;
    }
    setFile(candidate);
    setFileMeta(res.meta);
    setValidationError(null);
    return true;
  };

  const handleAreaSwitch = (nextArea) => {
    setArea(nextArea);
    setFile(null);
    setFileMeta(null);
    setValidationError(null);
    setSuccessMsg('');
    setMode('file');
  };

  const handleResourceTypeChange = async (nextType) => {
    if (area === 'academic') setAcademicType(nextType);
    else if (area === 'general') setGeneralType(nextType);
    const rule = RESOURCE_FILE_RULES[nextType];
    if (rule?.linkOnly) {
      setMode('link');
      setFile(null);
      setFileMeta(null);
      setValidationError(null);
      return;
    }
    if (file && mode === 'file') {
      await runFileValidation(file, nextType);
    } else {
      setValidationError(null);
    }
  };

  const handleFileChange = async (e) => {
    const selected = e.target.files?.[0];
    setSuccessMsg('');
    if (!selected) {
      setFile(null);
      setFileMeta(null);
      setValidationError(null);
      return;
    }
    const ok = await runFileValidation(selected, activeTypeForValidation);
    if (!ok) e.target.value = '';
  };

  const uploadToCloudinary = (targetFile) =>
    new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('file', targetFile);
      fd.append('upload_preset', UPLOAD_PRESET);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) setProgress(Math.round((ev.loaded / ev.total) * 100));
      };
      xhr.onload = () => {
        if (xhr.status === 200) resolve(JSON.parse(xhr.responseText));
        else reject(new Error('Cloudinary upload failed (' + xhr.status + ')'));
      };
      xhr.onerror = () => reject(new Error('Network error during upload.'));
      xhr.send(fd);
    });

  const duplicateAcademic =
    area === 'academic' &&
    title.trim().length > 4 &&
    existingAcademic.find(
      (r) =>
        r.status !== 'removed' &&
        r.department === departmentName &&
        r.title?.trim().toLowerCase() === title.trim().toLowerCase()
    );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (uploading) return;
    setValidationError(null);
    setSuccessMsg('');

    if (!user) {
      setValidationError({ title: 'Sign in required', message: 'Please sign in before uploading.' });
      return;
    }
    if (isSuspended) {
      setValidationError({ title: 'Account suspended', message: 'Suspended accounts cannot upload content.' });
      return;
    }
    if (!title.trim() || !description.trim()) {
      setValidationError({ title: 'Required fields missing', message: 'Please enter both Title and Description / Abstract.' });
      return;
    }

    if (area === 'academic' && (!facultyName || !departmentName)) {
      setValidationError({ title: 'Academic hierarchy required', message: 'Please select Faculty, Department, Year, and Semester.' });
      return;
    }
    if (area === 'research' && (!authors.trim() || !researchTopic.trim())) {
      setValidationError({ title: 'Research fields required', message: 'Please provide Authors and Research Topic.' });
      return;
    }

    let finalMeta = fileMeta;
    if (!isLinkOnly && mode === 'file') {
      const check = await validateResourceFile(file, activeTypeForValidation, maxMb);
      if (!check.valid) {
        setValidationError({ title: check.title, message: check.message });
        return;
      }
      finalMeta = check.meta;
    } else {
      const urlCheck = validateExternalUrl(externalLink);
      if (!urlCheck.valid) {
        setValidationError({ title: 'Invalid URL', message: urlCheck.message });
        return;
      }
    }

    setUploading(true);
    setProgress(0);
    try {
      let fileUrl = '';
      let externalUrl = '';
      let cloudinaryPublicId = '';

      if (!isLinkOnly && mode === 'file') {
        const resData = await uploadToCloudinary(file);
        if (!resData.secure_url) throw new Error('Cloudinary did not return a secure file URL.');
        fileUrl = resData.secure_url;
        cloudinaryPublicId = resData.public_id || '';
      } else {
        externalUrl = externalLink.trim();
        fileUrl = externalUrl;
      }

      const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);
      const uploaderName = userProfile?.username || user.displayName || user.email;
      const initialStatus = platformSettings?.requireApproval ? 'pending' : 'approved';

      if (area === 'academic') {
        const ref = await addDoc(collection(db, 'resources'), {
          title: title.trim(),
          description: description.trim(),
          faculty: facultyName,
          facultyId: facultyObj?.id || '',
          department: departmentName,
          departmentId: deptObj?.id || '',
          studyYear,
          studyYearLabel: yearObj?.name || '',
          semesterId,
          semesterLabel: semObj?.name || '',
          type: academicType,
          resourceType: academicType,
          tags,
          language,
          fileUrl,
          externalUrl,
          cloudinaryPublicId,
          fileName: finalMeta?.fileName || '',
          fileFormat: finalMeta?.fileFormat || 'LINK',
          fileSize: finalMeta?.fileSize || 0,
          uploadedBy: uploaderName,
          ownerId: user.uid,
          status: initialStatus,
          isVerified: false,
          viewCount: 0,
          downloadCount: 0,
          likeCount: 0,
          bookmarkCount: 0,
          commentCount: 0,
          ratingSum: 0,
          ratingCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg('Academic resource shared!');
        window.setTimeout(() => navigate(`/resource/${ref.id}`), 900);
      } else if (area === 'general') {
        const ref = await addDoc(collection(db, 'generalResources'), {
          title: title.trim(),
          description: description.trim(),
          topicId,
          topicName: selectedTopicObj?.name || topicId,
          subtopic: subtopic.trim(),
          resourceType: generalType,
          difficulty,
          language,
          relatedWebsite: relatedWebsite.trim(),
          additionalNotes: additionalNotes.trim(),
          tags,
          fileUrl,
          externalUrl,
          cloudinaryPublicId,
          fileName: finalMeta?.fileName || '',
          fileFormat: finalMeta?.fileFormat || 'LINK',
          fileSize: finalMeta?.fileSize || 0,
          uploadedBy: uploaderName,
          ownerId: user.uid,
          status: initialStatus,
          isVerified: false,
          viewCount: 0,
          downloadCount: 0,
          likeCount: 0,
          bookmarkCount: 0,
          commentCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg('General resource shared!');
        window.setTimeout(() => navigate(`/general-resources?open=${ref.id}`), 900);
      } else {
        const ref = await addDoc(collection(db, 'researchPapers'), {
          title: title.trim(),
          abstract: description.trim(),
          researchField,
          researchTopic: researchTopic.trim(),
          authors: authors.trim(),
          publicationYear: publicationYear.trim(),
          journalName: journalName.trim(),
          conferenceName: conferenceName.trim(),
          doi: doi.trim(),
          publisher: publisher.trim(),
          keywords: tags,
          language,
          methodology: methodology.trim(),
          citationInfo: citationInfo.trim(),
          additionalNotes: additionalNotes.trim(),
          sourceType: mode === 'file' ? 'pdf' : 'link',
          fileUrl,
          externalUrl,
          cloudinaryPublicId,
          fileName: finalMeta?.fileName || '',
          fileFormat: mode === 'file' ? 'PDF' : 'LINK',
          fileSize: finalMeta?.fileSize || 0,
          uploadedBy: uploaderName,
          ownerId: user.uid,
          verificationStatus: 'Unverified Submission',
          status: 'approved',
          viewCount: 0,
          downloadCount: 0,
          likeCount: 0,
          bookmarkCount: 0,
          commentCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSuccessMsg('Research paper shared to Research Library!');
        window.setTimeout(() => navigate(`/research-papers/${ref.id}`), 900);
      }
    } catch (err) {
      setValidationError({
        title: 'Save failed',
        message: `${err.message}. No incomplete Firestore record was created.`,
      });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="page-shell upload-page">
      <div className="page-hero-card">
        <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · UPLOAD CENTER</span>
        <h1>Share a Resource or Research Paper</h1>
        <p>Choose the exact content area below. Strict file validation checks extensions, MIME types, and file headers before upload.</p>
      </div>

      {/* 3 AREA TABS */}
      <div className="discovery-tabs" style={{ marginBottom: '20px' }}>
        <button type="button" className={`discovery-tab ${area === 'academic' ? 'active' : ''}`} onClick={() => handleAreaSwitch('academic')}>
          🏛️ Academic Resource
        </button>
        <button type="button" className={`discovery-tab ${area === 'general' ? 'active' : ''}`} onClick={() => handleAreaSwitch('general')}>
          💡 General Resource
        </button>
        <button type="button" className={`discovery-tab ${area === 'research' ? 'active' : ''}`} onClick={() => handleAreaSwitch('research')}>
          📑 Research Paper
        </button>
      </div>

      <form onSubmit={handleSubmit} className="upload-form-card">
        {/* AREA SPECIFIC FIELDS */}
        {area === 'academic' && (
          <div className="form-section">
            <h3>Academic Hierarchy (Faculty → Department → Year → Semester)</h3>
            <div className="form-grid-2">
              <label>
                Faculty *
                <select
                  value={facultyName}
                  onChange={(e) => {
                    setFacultyName(e.target.value);
                    setDepartmentName('');
                  }}
                  required
                >
                  <option value="">Select Faculty</option>
                  {facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                </select>
              </label>

              <label>
                Department *
                <select
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  disabled={!facultyName}
                  required
                >
                  <option value="">{facultyName ? 'Select Department' : 'Select Faculty First'}</option>
                  {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
              </label>

              <label>
                Academic Year *
                <select
                  value={studyYear}
                  onChange={(e) => {
                    const y = e.target.value;
                    setStudyYear(y);
                    const sems = getSemestersForYear(y);
                    setSemesterId(sems[0]?.id || '');
                  }}
                >
                  {STUDY_YEARS.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.label})</option>)}
                </select>
              </label>

              <label>
                Semester *
                <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
                  {semesters.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            </div>
          </div>
        )}

        {area === 'general' && (
          <div className="form-section">
            <h3>General Topic &amp; Classification</h3>
            <div className="form-grid-2">
              <label>
                Main Topic *
                <select value={topicId} onChange={(e) => { setTopicId(e.target.value); setSubtopic(''); }}>
                  {generalTopicsList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>

              <label>
                Subtopic (optional)
                <input
                  type="text"
                  list="subtopics-list"
                  placeholder="e.g. React, Deep Learning, IELTS"
                  value={subtopic}
                  onChange={(e) => setSubtopic(e.target.value)}
                />
                <datalist id="subtopics-list">
                  {(selectedTopicObj?.subtopics || []).map((st) => <option key={st} value={st} />)}
                </datalist>
              </label>

              <label>
                Difficulty Level
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  {DIFFICULTY_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>

              <label>
                Related Website (optional)
                <input type="url" placeholder="https://..." value={relatedWebsite} onChange={(e) => setRelatedWebsite(e.target.value)} />
              </label>
            </div>
          </div>
        )}

        {area === 'research' && (
          <div className="form-section">
            <h3>Research Paper Metadata</h3>
            <div className="form-grid-2">
              <label>
                Research Field *
                <select value={researchField} onChange={(e) => { setResearchField(e.target.value); setResearchTopic(''); }}>
                  {researchFieldsList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
                </select>
              </label>

              <label>
                Research Topic *
                <input
                  type="text"
                  list="research-topics-list"
                  placeholder="e.g. Natural Language Processing"
                  value={researchTopic}
                  onChange={(e) => setResearchTopic(e.target.value)}
                  required
                />
                <datalist id="research-topics-list">
                  {(selectedFieldObj?.topics || []).map((t) => <option key={t} value={t} />)}
                </datalist>
              </label>
            </div>

            <label>
              Author(s) *
              <input
                type="text"
                placeholder="e.g. A. Rahman, S. Akter, M. Hasan"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                required
              />
            </label>

            <div className="form-grid-3">
              <label>
                Publication Year (optional)
                <input type="number" placeholder="e.g. 2026" value={publicationYear} onChange={(e) => setPublicationYear(e.target.value)} />
              </label>
              <label>
                Journal Name (optional)
                <input type="text" placeholder="Optional for preprints" value={journalName} onChange={(e) => setJournalName(e.target.value)} />
              </label>
              <label>
                Conference Name (optional)
                <input type="text" placeholder="e.g. IEEE ICCIT" value={conferenceName} onChange={(e) => setConferenceName(e.target.value)} />
              </label>
              <label>
                DOI (optional)
                <input type="text" placeholder="10.1000/xyz123" value={doi} onChange={(e) => setDoi(e.target.value)} />
              </label>
              <label>
                Publisher (optional)
                <input type="text" placeholder="e.g. Springer, Elsevier" value={publisher} onChange={(e) => setPublisher(e.target.value)} />
              </label>
              <label>
                Methodology (optional)
                <input type="text" placeholder="e.g. Empirical, Survey" value={methodology} onChange={(e) => setMethodology(e.target.value)} />
              </label>
            </div>

            <label>
              Citation Information (optional)
              <input type="text" placeholder="BibTeX or APA citation..." value={citationInfo} onChange={(e) => setCitationInfo(e.target.value)} />
            </label>
          </div>
        )}

        {/* TITLE, DESCRIPTION & TAGS */}
        <div className="form-section">
          <h3>{area === 'research' ? 'Paper Title, Abstract & Keywords' : 'Resource Title, Description & Tags'}</h3>
          <label>
            Title *
            <input
              type="text"
              placeholder={area === 'research' ? 'Research paper title...' : 'Clear, descriptive title...'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </label>

          {duplicateAcademic && (
            <div className="alert-inline alert-warning">
              ⚠ A resource with this exact title already exists in {departmentName}. Check before submitting a duplicate.
            </div>
          )}

          <label>
            {area === 'research' ? 'Abstract / Short Description *' : 'Description *'}
            <textarea
              rows={3}
              placeholder={area === 'research' ? 'Provide a concise abstract...' : 'Summarize what this resource covers...'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>

          <div className="form-grid-2">
            <label>
              {area === 'research' ? 'Keywords (comma-separated)' : 'Tags (comma-separated)'}
              <input type="text" placeholder="e.g. notes, midterm, algorithms" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
            </label>
            <label>
              Language
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
          </div>

          {area !== 'academic' && (
            <label>
              Additional Notes (optional)
              <input type="text" placeholder="Any extra notes..." value={additionalNotes} onChange={(e) => setAdditionalNotes(e.target.value)} />
            </label>
          )}
        </div>

        {/* FILE TYPE & STRICT VALIDATION */}
        <div className="form-section">
          <h3>File Upload &amp; Strict Format Validation</h3>
          <div className="form-grid-2">
            {area !== 'research' ? (
              <label>
                Resource Type *
                <select value={activeTypeForValidation} onChange={(e) => handleResourceTypeChange(e.target.value)}>
                  {(area === 'general' ? GENERAL_RESOURCE_TYPES : ACADEMIC_RESOURCE_TYPES).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>
            ) : (
              <div className="rule-callout">
                <strong>Paper Source Format:</strong>
                <span>PDF Upload (.pdf only) or External Paper URL</span>
              </div>
            )}

            <div className="rule-callout">
              <strong>Accepted Format:</strong>
              <span>{activeRule.description} (Max {maxMb} MB)</span>
            </div>
          </div>

          {!isLinkOnly && (
            <div className="mode-toggle-row">
              <button type="button" className={`mode-btn ${mode === 'file' ? 'active' : ''}`} onClick={() => { setMode('file'); setValidationError(null); }}>
                <IconUpload size={15} /> {area === 'research' ? 'Upload PDF' : 'Upload File'}
              </button>
              <button type="button" className={`mode-btn ${mode === 'link' ? 'active' : ''}`} onClick={() => { setMode('link'); setFile(null); setFileMeta(null); setValidationError(null); }}>
                🔗 {area === 'research' ? 'External Paper Link' : 'External Link'}
              </button>
            </div>
          )}

          {mode === 'file' && !isLinkOnly ? (
            <div className="file-dropzone">
              <input type="file" accept={activeRule.acceptAttr} onChange={handleFileChange} />
              <p className="dropzone-hint">
                Strict validation: If <strong>PDF</strong> is selected and an image (JPG/PNG/WEBP) is chosen, upload is blocked immediately.
              </p>
              {file && fileMeta && (
                <div className="file-verified-chip">
                  <IconCheck size={15} />
                  <span>Validated: <strong>{fileMeta.fileName}</strong> ({fileMeta.fileFormat}, {(fileMeta.fileSize / 1024 / 1024).toFixed(2)} MB)</span>
                </div>
              )}
            </div>
          ) : (
            <label>
              External URL (HTTP / HTTPS) *
              <input type="url" placeholder="https://..." value={externalLink} onChange={(e) => setExternalLink(e.target.value)} />
            </label>
          )}

          {validationError && (
            <div className="validation-error-box" role="alert">
              <IconAlert size={20} />
              <div>
                <strong>{validationError.title}</strong>
                <p>{validationError.message}</p>
              </div>
            </div>
          )}
        </div>

        {uploading && mode === 'file' && !isLinkOnly && (
          <div className="upload-progress-bar">
            <div className="upload-progress-fill" style={{ width: `${progress}%` }}>Uploading {progress}%</div>
          </div>
        )}

        {successMsg && <div className="alert-inline alert-success">{successMsg}</div>}

        <div>
          <button type="submit" className="btn-primary btn-lg" disabled={uploading || isSuspended}>
            {uploading ? 'Uploading...' : area === 'research' ? 'Share to Research Library' : 'Share to URH'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Upload;
