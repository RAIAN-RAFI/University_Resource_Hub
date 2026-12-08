// Strict file validation engine for Academic Resources, General Resources, Research Papers & Routines

export const DEFAULT_MAX_FILE_SIZE_MB = 9;

export const RESOURCE_FILE_RULES = {
  PDF: {
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf'],
    acceptAttr: '.pdf,application/pdf',
    description: 'PDF (.pdf) only',
  },
  Book: {
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf'],
    acceptAttr: '.pdf,application/pdf',
    description: 'PDF book (.pdf) only',
  },
  Note: {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    acceptAttr: '.pdf,.doc,.docx',
    description: 'PDF or Word documents (.pdf, .doc, .docx)',
  },
  Document: {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    acceptAttr: '.pdf,.doc,.docx',
    description: 'DOC, DOCX, or PDF (.doc, .docx, .pdf)',
  },
  Slide: {
    extensions: ['.pdf', '.ppt', '.pptx'],
    mimeTypes: [
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    acceptAttr: '.pdf,.ppt,.pptx',
    description: 'PPT, PPTX, or PDF (.ppt, .pptx, .pdf)',
  },
  Presentation: {
    extensions: ['.pdf', '.ppt', '.pptx'],
    mimeTypes: [
      'application/pdf',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    acceptAttr: '.pdf,.ppt,.pptx',
    description: 'PPT, PPTX, or PDF (.ppt, .pptx, .pdf)',
  },
  'Lab Report': {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    acceptAttr: '.pdf,.doc,.docx',
    description: 'PDF or Word documents (.pdf, .doc, .docx)',
  },
  Assignment: {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    acceptAttr: '.pdf,.doc,.docx',
    description: 'PDF or Word documents (.pdf, .doc, .docx)',
  },
  'Previous Year Question': {
    extensions: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/jpeg',
      'image/png',
      'image/webp',
    ],
    acceptAttr: '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp',
    description: 'PDF, Word, or clear question paper images',
  },
  'Solved Paper': {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    acceptAttr: '.pdf,.doc,.docx',
    description: 'PDF or Word documents (.pdf, .doc, .docx)',
  },
  Tutorial: {
    extensions: ['.pdf', '.doc', '.docx', '.ppt', '.pptx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ],
    acceptAttr: '.pdf,.doc,.docx,.ppt,.pptx',
    description: 'PDF, Word, or Slides (.pdf, .doc, .docx, .ppt, .pptx)',
  },
  Image: {
    extensions: ['.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    acceptAttr: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
    description: 'Images (.jpg, .jpeg, .png, .webp) only',
  },
  'External Link': { extensions: [], mimeTypes: [], acceptAttr: '', description: 'Valid URL only', linkOnly: true },
  'Video Link': { extensions: [], mimeTypes: [], acceptAttr: '', description: 'Valid Video URL only', linkOnly: true },
  'Website Link': { extensions: [], mimeTypes: [], acceptAttr: '', description: 'Valid Website URL only', linkOnly: true },
  Other: {
    extensions: ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png', '.webp'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/jpeg',
      'image/png',
      'image/webp',
    ],
    acceptAttr: '.pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp',
    description: 'PDF, Word, Slides, or Image',
  },
};

export function getExtension(filename = '') {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function getShortDetectedLabel(file) {
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  if (mime.includes('jpeg') || ext === '.jpg' || ext === '.jpeg') return 'JPG';
  if (mime.includes('png') || ext === '.png') return 'PNG';
  if (mime.includes('webp') || ext === '.webp') return 'WEBP';
  if (mime.startsWith('image/')) return ext ? ext.replace('.', '').toUpperCase() : 'image';
  if (mime === 'application/pdf' || ext === '.pdf') return 'PDF';
  if (ext) return ext.replace('.', '').toUpperCase();
  return 'unsupported file';
}

async function inspectMagicBytes(file) {
  try {
    const slice = file.slice(0, 12);
    const buf = await slice.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 4) return 'unknown';

    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return 'pdf';
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image';
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image';
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image';
    if (
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    ) return 'image';
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'ooxml';
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return 'ole2';
    return 'other';
  } catch {
    return 'unknown';
  }
}

export async function validateResourceFile(file, resourceType, maxMb = DEFAULT_MAX_FILE_SIZE_MB) {
  if (!file) {
    return { valid: false, title: 'No file selected', message: 'Please select a file to upload.' };
  }
  if (file.size === 0) {
    return { valid: false, title: 'Empty file', message: 'The selected file is empty (0 bytes) and cannot be uploaded.' };
  }
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      title: `File exceeds ${maxMb} MB limit`,
      message: `This file is ${(file.size / 1024 / 1024).toFixed(2)} MB. Max upload size is ${maxMb} MB — please compress it or use an external link.`,
    };
  }

  const rule = RESOURCE_FILE_RULES[resourceType];
  if (!rule) {
    return { valid: false, title: 'Invalid resource type', message: `Unsupported resource type "${resourceType}".` };
  }
  if (rule.linkOnly) {
    return { valid: false, title: 'Link-only resource type', message: `${resourceType} requires a valid URL rather than a file upload.` };
  }

  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const shortLabel = getShortDetectedLabel(file);

  const extValid = rule.extensions.includes(ext);
  const mimeValid = !mime || rule.mimeTypes.includes(mime);

  if (!extValid || !mimeValid) {
    if (resourceType === 'PDF' || resourceType === 'Book') {
      return {
        valid: false,
        title: 'File type mismatch',
        message: `File type mismatch! You selected ${resourceType}, but uploaded ${shortLabel}. Please upload a valid PDF file.`,
      };
    }
    return {
      valid: false,
      title: 'File type mismatch',
      message: `File type mismatch! You selected ${resourceType}, but uploaded ${shortLabel}. Allowed formats: ${rule.description}.`,
    };
  }

  const sig = await inspectMagicBytes(file);
  if (ext === '.pdf' && sig !== 'pdf' && sig !== 'unknown') {
    return {
      valid: false,
      title: 'File type mismatch',
      message: `File type mismatch! You selected ${resourceType}, but "${file.name}" does not contain valid PDF data. Please upload a valid PDF file.`,
    };
  }
  if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext) && sig !== 'image' && sig !== 'unknown') {
    return {
      valid: false,
      title: 'Invalid image file',
      message: `"${file.name}" does not contain valid image data.`,
    };
  }
  if (['.docx', '.pptx'].includes(ext) && sig !== 'ooxml' && sig !== 'unknown') {
    return {
      valid: false,
      title: 'Invalid Office document',
      message: `"${file.name}" is not a valid ${ext.toUpperCase()} document.`,
    };
  }

  return {
    valid: true,
    meta: {
      fileName: file.name,
      fileFormat: ext.replace('.', '').toUpperCase() || 'FILE',
      fileMimeType: mime || rule.mimeTypes[0] || 'application/octet-stream',
      fileSize: file.size,
    },
  };
}

export function validateExternalUrl(urlString) {
  if (!urlString || !urlString.trim()) {
    return { valid: false, message: 'Please enter a valid HTTP or HTTPS URL.' };
  }
  try {
    const parsed = new URL(urlString.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, message: 'URL must begin with http:// or https://' };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, message: 'Please enter a valid URL (e.g. https://arxiv.org/abs/...).' };
  }
}

export function validateImageFile(file, maxMb = DEFAULT_MAX_FILE_SIZE_MB) {
  return validateResourceFile(file, 'Image', maxMb);
}

export function formatFileSize(bytes = 0) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
