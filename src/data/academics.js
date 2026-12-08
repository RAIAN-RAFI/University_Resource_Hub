// University Resource Hub (URH) — Core Academic, General Topics, Research Fields, Routines & Announcement Constants
// Strictly NO course system and NO instructor system.

export const STUDY_YEARS = [
  { id: 'year-1', number: 1, name: 'Year 1', label: 'First Year', semesters: [1, 2] },
  { id: 'year-2', number: 2, name: 'Year 2', label: 'Second Year', semesters: [3, 4] },
  { id: 'year-3', number: 3, name: 'Year 3', label: 'Third Year', semesters: [5, 6] },
  { id: 'year-4', number: 4, name: 'Year 4', label: 'Fourth Year', semesters: [7, 8] },
];

export const ALL_SEMESTERS = [
  { id: 'semester-1', number: 1, yearId: 'year-1', name: 'Semester 1', label: '1st Semester' },
  { id: 'semester-2', number: 2, yearId: 'year-1', name: 'Semester 2', label: '2nd Semester' },
  { id: 'semester-3', number: 3, yearId: 'year-2', name: 'Semester 3', label: '3rd Semester' },
  { id: 'semester-4', number: 4, yearId: 'year-2', name: 'Semester 4', label: '4th Semester' },
  { id: 'semester-5', number: 5, yearId: 'year-3', name: 'Semester 5', label: '5th Semester' },
  { id: 'semester-6', number: 6, yearId: 'year-3', name: 'Semester 6', label: '6th Semester' },
  { id: 'semester-7', number: 7, yearId: 'year-4', name: 'Semester 7', label: '7th Semester' },
  { id: 'semester-8', number: 8, yearId: 'year-4', name: 'Semester 8', label: '8th Semester' },
];

export function getSemestersForYear(yearId, customSemesters = []) {
  const base = ALL_SEMESTERS.filter((s) => s.yearId === yearId);
  const extra = customSemesters.filter((s) => s.yearId === yearId);
  return [...base, ...extra];
}

export const DEFAULT_FACULTIES = [
  {
    id: 'science',
    slug: 'science',
    name: 'Faculty of Science',
    shortName: 'Science',
    icon: '🔬',
    description: 'Mathematics, Physics, Chemistry, Statistics, and Pharmacy notes, lab reports, and past papers.',
    departments: [
      { id: 'math', slug: 'math', name: 'Mathematics', shortName: 'MATH', description: 'Pure and applied mathematics resources.' },
      { id: 'physics', slug: 'physics', name: 'Physics', shortName: 'PHY', description: 'Mechanics, electromagnetism, quantum, and lab guides.' },
      { id: 'chemistry', slug: 'chemistry', name: 'Chemistry', shortName: 'CHEM', description: 'Organic, inorganic, physical, and analytical chemistry.' },
      { id: 'statistics', slug: 'statistics', name: 'Statistics', shortName: 'STAT', description: 'Probability, statistical inference, and data modeling.' },
      { id: 'pharmacy', slug: 'pharmacy', name: 'Pharmacy', shortName: 'PHARM', description: 'Pharmacology, pharmaceutics, and medicinal chemistry.' },
    ],
  },
  {
    id: 'engineering',
    slug: 'engineering',
    name: 'Faculty of Engineering',
    shortName: 'Engineering',
    icon: '⚙️',
    description: 'Computer Science & Engineering and Information & Communication Technology materials.',
    departments: [
      { id: 'cse', slug: 'cse', name: 'Computer Science and Engineering', shortName: 'CSE', description: 'Algorithms, systems, software engineering, and computing notes.' },
      { id: 'ict', slug: 'ict', name: 'Information and Communication Technology', shortName: 'ICT', description: 'Networking, signal processing, web, and telecommunications.' },
    ],
  },
  {
    id: 'business-studies',
    slug: 'business-studies',
    name: 'Faculty of Business Studies',
    shortName: 'Business Studies',
    icon: '📊',
    description: 'Management, accounting, marketing, and finance study notes and solved cases.',
    departments: [
      { id: 'management', slug: 'management', name: 'Management Studies', shortName: 'MGT', description: 'Organizational behavior, HRM, and strategic management.' },
      { id: 'ais', slug: 'ais', name: 'Accounting and Information Systems', shortName: 'AIS', description: 'Financial accounting, auditing, taxation, and ERP.' },
      { id: 'marketing', slug: 'marketing', name: 'Marketing', shortName: 'MKT', description: 'Consumer behavior, brand strategy, and digital marketing.' },
      { id: 'finance', slug: 'finance', name: 'Finance and Banking', shortName: 'FIN', description: 'Corporate finance, investment, and banking operations.' },
    ],
  },
  {
    id: 'social-sciences',
    slug: 'social-sciences',
    name: 'Faculty of Social Sciences',
    shortName: 'Social Sciences',
    icon: '🌐',
    description: 'Economics, public administration, anthropology, journalism, and archaeology.',
    departments: [
      { id: 'economics', slug: 'economics', name: 'Economics', shortName: 'ECON', description: 'Microeconomics, macroeconomics, and econometrics.' },
      { id: 'pub-admin', slug: 'pub-admin', name: 'Public Administration', shortName: 'PAD', description: 'Public policy, governance, and administrative theory.' },
      { id: 'anthropology', slug: 'anthropology', name: 'Anthropology', shortName: 'ANTH', description: 'Cultural anthropology, social theory, and ethnography.' },
      { id: 'mcj', slug: 'mcj', name: 'Mass Communication and Journalism', shortName: 'MCJ', description: 'Media studies, journalism, and communication models.' },
      { id: 'archaeology', slug: 'archaeology', name: 'Archaeology', shortName: 'ARCH', description: 'Heritage, fieldwork methods, and South Asian history.' },
    ],
  },
  {
    id: 'arts-humanities',
    slug: 'arts-humanities',
    name: 'Faculty of Arts and Humanities',
    shortName: 'Arts & Humanities',
    icon: '📖',
    description: 'Literature, linguistics, criticism, and cultural studies in English and Bangla.',
    departments: [
      { id: 'english', slug: 'english', name: 'English', shortName: 'ENG', description: 'Literature, linguistics, ELT, and critical theory.' },
      { id: 'bangla', slug: 'bangla', name: 'Bangla', shortName: 'BNG', description: 'Bangla literature, prosody, and linguistic history.' },
    ],
  },
  {
    id: 'law',
    slug: 'law',
    name: 'Faculty of Law',
    shortName: 'Law',
    icon: '⚖️',
    description: 'Jurisprudence, constitutional law, statutes, case briefs, and past exam papers.',
    departments: [
      { id: 'law', slug: 'law', name: 'Law', shortName: 'LAW', description: 'Constitutional, criminal, civil, and international law.' },
    ],
  },
];

export const ACADEMIC_RESOURCE_TYPES = [
  'PDF',
  'Note',
  'Book',
  'Slide',
  'Lab Report',
  'Assignment',
  'Previous Year Question',
  'Solved Paper',
  'Image',
  'External Link',
];

export const GENERAL_RESOURCE_TYPES = [
  'PDF',
  'Document',
  'Book',
  'Tutorial',
  'Video Link',
  'Presentation',
  'Image',
  'Website Link',
  'Other',
];

export const DEFAULT_GENERAL_TOPICS = [
  { id: 'programming', slug: 'programming', name: 'Programming', icon: '💻', description: 'C, C++, Python, Java, algorithms, and competitive programming.', subtopics: ['Python', 'C / C++', 'Java', 'Algorithms', 'Git & CLI'] },
  { id: 'web-development', slug: 'web-development', name: 'Web Development', icon: '🌍', description: 'HTML, CSS, JavaScript, React, Node.js, databases, and deployment.', subtopics: ['Frontend', 'Backend', 'Full Stack', 'Databases', 'APIs'] },
  { id: 'artificial-intelligence', slug: 'artificial-intelligence', name: 'Artificial Intelligence', icon: '🤖', description: 'AI foundations, LLMs, prompt engineering, and autonomous agents.', subtopics: ['LLMs', 'Agents', 'Search & Logic', 'AI Ethics'] },
  { id: 'machine-learning', slug: 'machine-learning', name: 'Machine Learning', icon: '📈', description: 'Supervised learning, deep neural networks, PyTorch, and MLOps.', subtopics: ['Deep Learning', 'NLP', 'Computer Vision', 'Scikit-Learn'] },
  { id: 'cybersecurity', slug: 'cybersecurity', name: 'Cybersecurity', icon: '🛡️', description: 'Network security, ethical hacking, cryptography, and OWASP.', subtopics: ['Cryptography', 'Web Security', 'CTF & Forensics'] },
  { id: 'graphic-design', slug: 'graphic-design', name: 'Graphic Design', icon: '🎨', description: 'UI/UX design, Figma, typography, branding, and visual systems.', subtopics: ['UI/UX', 'Figma', 'Typography', 'Branding'] },
  { id: 'software-engineering', slug: 'software-engineering', name: 'Software Engineering', icon: '🏗️', description: 'System design, architecture, testing, DevOps, and clean code.', subtopics: ['System Design', 'Testing', 'DevOps'] },
  { id: 'career-development', slug: 'career-development', name: 'Career Development', icon: '🚀', description: 'CV templates, technical interview prep, scholarships, and internships.', subtopics: ['Resume / CV', 'Interview Prep', 'Higher Study'] },
  { id: 'freelancing', slug: 'freelancing', name: 'Freelancing', icon: '💼', description: 'Client communication, portfolio building, and remote work skills.', subtopics: ['Portfolio', 'Proposals', 'Productized Skills'] },
  { id: 'research-skills', slug: 'research-skills', name: 'Research Skills', icon: '📝', description: 'LaTeX, academic writing, citation tools, and literature reviews.', subtopics: ['LaTeX', 'Academic Writing', 'Citation Tools'] },
  { id: 'language-learning', slug: 'language-learning', name: 'Language Learning', icon: '🗣️', description: 'IELTS, GRE, English writing, Bangla grammar, and spoken fluency.', subtopics: ['IELTS', 'GRE', 'Academic English'] },
  { id: 'mathematics', slug: 'mathematics', name: 'Mathematics', icon: '∑', description: 'General math, linear algebra, olympiad problem solving, and logic.', subtopics: ['Linear Algebra', 'Probability', 'Discrete Math'] },
  { id: 'general-knowledge', slug: 'general-knowledge', name: 'General Knowledge', icon: '📚', description: 'BCS, current affairs, analytical reasoning, and aptitude guides.', subtopics: ['Aptitude', 'Current Affairs'] },
  { id: 'personal-development', slug: 'personal-development', name: 'Personal Development', icon: '🌱', description: 'Time management, study habits, note-taking systems, and focus.', subtopics: ['Productivity', 'Study Methods'] },
  { id: 'technology', slug: 'technology', name: 'Technology', icon: '⚡', description: 'Cloud computing, Linux, hardware, and emerging tech tools.', subtopics: ['Linux', 'Cloud', 'Productivity Tools'] },
  { id: 'other', slug: 'other', name: 'Other Educational Topics', icon: '✨', description: 'Cross-disciplinary guides, club handbooks, and student initiatives.', subtopics: ['Guides', 'Handbooks'] },
];

export const DEFAULT_RESEARCH_FIELDS = [
  { id: 'computer-science', name: 'Computer Science', topics: ['Artificial Intelligence', 'Machine Learning', 'Deep Learning', 'Natural Language Processing', 'Computer Vision', 'Distributed Systems', 'Cybersecurity'] },
  { id: 'artificial-intelligence', name: 'Artificial Intelligence', topics: ['Machine Learning', 'Deep Learning', 'Natural Language Processing', 'Computer Vision', 'Reinforcement Learning'] },
  { id: 'machine-learning', name: 'Machine Learning', topics: ['Supervised Learning', 'Graph Neural Networks', 'Transformers', 'Federated Learning'] },
  { id: 'data-science', name: 'Data Science', topics: ['Big Data Analytics', 'Statistical Modeling', 'Data Mining', 'Bioinformatics'] },
  { id: 'engineering', name: 'Engineering', topics: ['VLSI & Embedded Systems', 'Telecommunications', 'IoT', 'Renewable Energy'] },
  { id: 'mathematics', name: 'Mathematics', topics: ['Applied Mathematics', 'Numerical Analysis', 'Topology', 'Cryptography'] },
  { id: 'physics', name: 'Physics', topics: ['Quantum Mechanics', 'Condensed Matter', 'Optics & Photonics', 'Astrophysics'] },
  { id: 'chemistry', name: 'Chemistry', topics: ['Organic Synthesis', 'Materials Chemistry', 'Computational Chemistry', 'Analytical Methods'] },
  { id: 'biology', name: 'Biology', topics: ['Genetics', 'Microbiology', 'Molecular Biology', 'Ecology'] },
  { id: 'medical-science', name: 'Medical Science', topics: ['Pharmacology', 'Public Health', 'Clinical Trials', 'Immunology'] },
  { id: 'business-management', name: 'Business and Management', topics: ['Corporate Strategy', 'Supply Chain', 'FinTech', 'Organizational Behavior'] },
  { id: 'economics', name: 'Economics', topics: ['Development Economics', 'Econometrics', 'Macroeconomic Policy', 'Behavioral Economics'] },
  { id: 'social-sciences', name: 'Social Sciences', topics: ['Public Policy', 'Media & Communication', 'Cultural Studies', 'Governance'] },
  { id: 'environmental-science', name: 'Environmental Science', topics: ['Climate Change', 'Sustainability', 'Water Resources'] },
  { id: 'education', name: 'Education', topics: ['EdTech', 'Pedagogy', 'Curriculum Design'] },
  { id: 'law', name: 'Law', topics: ['Constitutional Law', 'International Law', 'Cyber Law', 'Human Rights'] },
  { id: 'arts-humanities', name: 'Arts and Humanities', topics: ['Literature', 'Linguistics', 'History & Heritage'] },
  { id: 'other', name: 'Other', topics: ['Interdisciplinary Research'] },
];

export const ROUTINE_TYPES = [
  'Class Routine',
  'Midterm Routine',
  'Final Exam Routine',
  'Lab Exam Routine',
  'Class Test Schedule',
  'Other Academic Schedule',
];

export const ANNOUNCEMENT_CATEGORIES = [
  'Important University Notice',
  'Exam Notice',
  'Registration Notice',
  'Admission Announcement',
  'Class Suspension Notice',
  'Holiday Notice',
  'Academic Update',
  'Department Announcement',
  'Faculty Announcement',
  'Scholarship Information',
  'Competition Notice',
  'Seminar & Workshop',
  'Career Opportunity',
  'Website Maintenance',
];

export const ANNOUNCEMENT_PRIORITIES = ['Normal', 'Important', 'Urgent'];
export const DIFFICULTY_LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const LANGUAGES = ['English', 'Bangla'];
export const PAPER_VERIFICATION_STATUSES = ['Unverified Submission', 'Under Review', 'Admin Verified'];

export function mergeFaculties(customFaculties = [], customDepartments = []) {
  const list = DEFAULT_FACULTIES.map((f) => ({
    ...f,
    departments: [...f.departments],
  }));
  for (const cf of customFaculties) {
    const existing = list.find((f) => f.id === cf.id || f.name === cf.name);
    if (existing) {
      Object.assign(existing, cf, { departments: existing.departments });
    } else {
      list.push({
        ...cf,
        slug: cf.slug || cf.id,
        icon: cf.icon || '🏛️',
        departments: [],
      });
    }
  }
  for (const cd of customDepartments) {
    const fac = list.find((f) => f.id === cd.facultyId || f.name === cd.facultyName);
    if (fac && !fac.departments.some((d) => d.id === cd.id || d.name === cd.name)) {
      fac.departments.push({ ...cd, slug: cd.slug || cd.id });
    }
  }
  return list;
}

export function findFaculty(identifier, facultiesList = DEFAULT_FACULTIES) {
  if (!identifier) return null;
  const norm = String(identifier).toLowerCase().trim();
  return (
    facultiesList.find(
      (f) => f.id === norm || f.slug === norm || f.name.toLowerCase() === norm
    ) || null
  );
}

export function findDepartment(departmentIdentifier, facultyIdentifier = null, facultiesList = DEFAULT_FACULTIES) {
  if (!departmentIdentifier) return null;
  const norm = String(departmentIdentifier).toLowerCase().trim();
  const pool = facultyIdentifier
    ? [findFaculty(facultyIdentifier, facultiesList)].filter(Boolean)
    : facultiesList;
  for (const fac of pool) {
    const dep = (fac.departments || []).find(
      (d) =>
        d.id === norm ||
        d.slug === norm ||
        d.name.toLowerCase() === norm ||
        d.shortName?.toLowerCase() === norm
    );
    if (dep) return { faculty: fac, department: dep };
  }
  return null;
}

export function mergeGeneralTopics(customTopics = []) {
  const map = new Map(DEFAULT_GENERAL_TOPICS.map((t) => [t.id, { ...t }]));
  customTopics.forEach((ct) => {
    map.set(ct.id, { icon: '📁', subtopics: [], ...map.get(ct.id), ...ct });
  });
  return Array.from(map.values());
}

export function mergeResearchFields(customFields = []) {
  const map = new Map(DEFAULT_RESEARCH_FIELDS.map((f) => [f.id, { ...f }]));
  customFields.forEach((cf) => {
    map.set(cf.id, { topics: [], ...map.get(cf.id), ...cf });
  });
  return Array.from(map.values());
}
