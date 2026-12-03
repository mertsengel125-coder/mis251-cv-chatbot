const cvElements = {
  name: document.getElementById('cv-name'),
  departments: document.getElementById('cv-departments'),
  status: document.getElementById('cv-status'),
  university: document.getElementById('cv-university'),
  meta: document.getElementById('cv-meta'),
  summary: document.getElementById('cv-summary'),
  experienceList: document.getElementById('experience-list'),
  educationList: document.getElementById('education-list'),
  extracurricularList: document.getElementById('extracurricular-list'),
  skillsList: document.getElementById('skills-list'),
  languagesList: document.getElementById('languages-list'),
  errorBanner: document.getElementById('cv-error-banner'),
};

const chatElements = {
  panel: document.getElementById('chat-panel'),
  messages: document.getElementById('chat-messages'),
  form: document.getElementById('chat-form'),
  input: document.getElementById('chat-input'),
  submitBtn: document.getElementById('chat-submit-btn'),
  clearBtn: document.getElementById('clear-chat-btn'),
  closeBtn: document.getElementById('close-chat-btn'),
  mobileToggle: document.getElementById('mobile-chat-toggle'),
  promptChips: Array.from(document.querySelectorAll('.prompt-chip')),
};

const chatHistory = [];
let isSending = false;

function el(tag, className, textContent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (textContent !== undefined) node.textContent = textContent;
  return node;
}

function renderTimelineEntry({ title, period, subtitle, location, badge, bullets }) {
  const item = el('article', 'timeline-item');

  const topRow = el('div', 'item-top');
  topRow.appendChild(el('h3', 'item-title', title));
  if (period) {
    topRow.appendChild(el('span', 'item-period', period));
  }
  item.appendChild(topRow);

  if (subtitle || location) {
    const subRow = el('div', 'item-subtitle-row');
    if (subtitle) {
      subRow.appendChild(el('p', 'item-subtitle', subtitle));
    }
    if (location) {
      subRow.appendChild(el('span', 'item-location', location));
    }
    item.appendChild(subRow);
  }

  if (badge) {
    item.appendChild(el('span', 'item-badge', badge));
  }

  if (Array.isArray(bullets) && bullets.length > 0) {
    const ul = el('ul', 'item-bullets');
    for (const line of bullets) {
      ul.appendChild(el('li', '', line));
    }
    item.appendChild(ul);
  }

  return item;
}

function renderDepartments(departments) {
  cvElements.departments.replaceChildren();
  const list = Array.isArray(departments) && departments.length > 0
    ? departments
    : ['International Trade', 'Management Information Systems'];

  list.forEach((dept, index) => {
    if (index > 0) {
      const amp = el('span', 'dept-amp', '&');
      amp.setAttribute('aria-hidden', 'true');
      cvElements.departments.appendChild(amp);
    }
    cvElements.departments.appendChild(el('span', 'dept-name', dept));
  });
}

function renderCv(cv) {
  const { profile, experience, education, extracurriculars, skills, languages } = cv;

  cvElements.name.textContent = profile.name;
  renderDepartments(profile.departments);
  cvElements.status.textContent = profile.statusLine;
  cvElements.university.textContent = profile.university;
  cvElements.summary.textContent = profile.summary;

  cvElements.meta.replaceChildren();
  if (profile.location) {
    cvElements.meta.appendChild(el('span', '', profile.location));
  }
  if (profile.email) {
    const emailLink = el('a', '', profile.email);
    emailLink.href = `mailto:${profile.email}`;
    cvElements.meta.appendChild(emailLink);
  }

  cvElements.experienceList.replaceChildren(
    ...experience.map((exp) =>
      renderTimelineEntry({
        title: exp.company,
        period: exp.period,
        subtitle: exp.role,
        location: exp.location,
        bullets: exp.bullets,
      })
    )
  );

  cvElements.educationList.replaceChildren(
    ...education.map((edu) =>
      renderTimelineEntry({
        title: edu.institution,
        period: edu.period,
        subtitle: edu.degree,
        location: edu.location,
        badge: edu.gpa ? `GPA: ${edu.gpa}` : '',
        bullets: edu.highlights,
      })
    )
  );

  cvElements.extracurricularList.replaceChildren(
    ...extracurriculars.map((act) =>
      renderTimelineEntry({
        title: act.organization,
        period: act.period,
        subtitle: act.role,
        bullets: act.highlights,
      })
    )
  );

  cvElements.skillsList.replaceChildren(
    ...(skills?.technical || []).map((skill) => el('li', '', skill))
  );

  cvElements.languagesList.replaceChildren(
    ...(languages || []).map((lang) => {
      const li = el('li');
      li.appendChild(el('span', '', lang.name));
      li.appendChild(el('span', 'language-level', lang.proficiency));
      return li;
    })
  );
}

async function loadCv() {
  try {
    const res = await fetch('/api/cv');
    if (!res.ok) {
      throw new Error('Unable to load CV data.');
    }
    const cv = await res.json();
    renderCv(cv);
  } catch (err) {
    cvElements.errorBanner.textContent =
      err?.message || 'Unable to load CV data right now.';
    cvElements.errorBanner.classList.remove('hidden');
  }
}

/**
 * Safely renders plain text with simple bold (**text**) and bullet lines into DOM nodes.
 * Never uses innerHTML.
 */
function appendFormattedText(container, text) {
  const lines = text.split('\n');
  let activeList = null;

  const appendInlineSegments = (parent, lineText) => {
    const parts = lineText.split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        parent.appendChild(el('strong', '', part.slice(2, -2)));
      } else if (part) {
        parent.appendChild(document.createTextNode(part));
      }
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      activeList = null;
      continue;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!activeList) {
        activeList = document.createElement('ul');
        container.appendChild(activeList);
      }
      const li = document.createElement('li');
      appendInlineSegments(li, line.slice(2).trim());
      activeList.appendChild(li);
    } else {
      activeList = null;
      const p = document.createElement('p');
      appendInlineSegments(p, line);
      container.appendChild(p);
    }
  }
}

function addMessage(role, text, extraClass = '') {
  const bubble = el(
    'div',
    `msg ${role === 'user' ? 'msg-user' : 'msg-assistant'} ${extraClass}`.trim()
  );
  if (role === 'user') {
    bubble.appendChild(el('p', '', text));
  } else {
    appendFormattedText(bubble, text);
  }
  chatElements.messages.appendChild(bubble);
  chatElements.messages.scrollTop = chatElements.messages.scrollHeight;
  return bubble;
}

function setBusy(busy) {
  isSending = busy;
  chatElements.submitBtn.disabled = busy;
  chatElements.input.disabled = busy;
  for (const chip of chatElements.promptChips) {
    chip.disabled = busy;
  }
}

function addWelcomeMessage() {
  chatElements.messages.replaceChildren();
  addMessage(
    'assistant',
    "Hello! I'm Arif Mert Şengel's AI Resume Assistant. Feel free to ask about his International Trade & Management Information Systems double major at Boğaziçi University, his operations and finance experience, technical skills, or languages."
  );
}

async function sendChatMessage(rawText) {
  const text = rawText.trim();
  if (!text || isSending) return;

  addMessage('user', text);
  chatElements.input.value = '';
  setBusy(true);

  const typingBubble = addMessage('assistant', 'Thinking...', 'msg-typing');

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        history: chatHistory,
      }),
    });

    const data = await response.json().catch(() => ({}));
    typingBubble.remove();

    if (!response.ok) {
      addMessage(
        'assistant',
        data.error || 'Sorry, I could not process that request right now.',
        'msg-error'
      );
      return;
    }

    const replyText = data.reply || 'I did not receive a response.';
    addMessage('assistant', replyText);

    chatHistory.push({ role: 'user', text });
    chatHistory.push({ role: 'model', text: replyText });
    if (chatHistory.length > 20) {
      chatHistory.splice(0, chatHistory.length - 20);
    }
  } catch {
    typingBubble.remove();
    addMessage(
      'assistant',
      'Network error while contacting the server. Please try again.',
      'msg-error'
    );
  } finally {
    setBusy(false);
    chatElements.input.focus();
  }
}

function setupEventListeners() {
  document.getElementById('print-cv-btn').addEventListener('click', () => {
    window.print();
  });

  chatElements.form.addEventListener('submit', (event) => {
    event.preventDefault();
    sendChatMessage(chatElements.input.value);
  });

  chatElements.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendChatMessage(chatElements.input.value);
    }
  });

  for (const chip of chatElements.promptChips) {
    chip.addEventListener('click', () => {
      const prompt = chip.getAttribute('data-prompt') || '';
      sendChatMessage(prompt);
    });
  }

  chatElements.clearBtn.addEventListener('click', () => {
    chatHistory.length = 0;
    addWelcomeMessage();
  });

  const openMobileChat = () => {
    chatElements.panel.classList.add('open');
    chatElements.mobileToggle.setAttribute('aria-expanded', 'true');
    chatElements.input.focus();
  };

  const closeMobileChat = () => {
    chatElements.panel.classList.remove('open');
    chatElements.mobileToggle.setAttribute('aria-expanded', 'false');
  };

  chatElements.mobileToggle.addEventListener('click', openMobileChat);
  chatElements.closeBtn.addEventListener('click', closeMobileChat);
  chatElements.panel.addEventListener('click', (event) => {
    if (event.target === chatElements.panel) {
      closeMobileChat();
    }
  });
}

addWelcomeMessage();
setupEventListeners();
loadCv();
