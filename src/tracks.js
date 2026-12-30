// =====================================================================
// Technology Focus Tracks & Tailored Key Responsibilities
// ---------------------------------------------------------------------
// To add a new Technology Focus in the future, simply copy any object
// below and append it to TRACK_PRESETS. Everything else (autocomplete,
// optional quick-select chip, and Key Responsibilities matching) updates
// automatically!
//
// Example:
// {
//   label: 'Blockchain Development',
//   value: 'Blockchain & Web3 Development',
//   chip: 'Web3', // Optional: omit if you don't want a quick-select chip
//   keywords: ['blockchain', 'web3', 'solidity', 'ethereum'],
//   items: [
//     'First responsibility...',
//     ...
//   ],
// }
// =====================================================================

export const TRACK_PRESETS = [
  {
    label: 'Data & Business Analytics',
    value: 'Data Science & Analytics',
    chip: 'Data',
    keywords: ['data', 'analytic', 'business analyst', 'power bi', 'tableau', 'excel', 'bi ', 'sql'],
    items: [
      'Collect, clean, and analyze business data to support decision-making.',
      'Develop interactive dashboards and reports using Excel and Power BI.',
      'Write SQL queries to extract, validate, and manage business data.',
      'Identify trends, patterns, and key performance indicators (KPIs).',
      'Assist in statistical analysis, predictive analytics, and business forecasting using Python.',
      'Collaborate with cross-functional teams to deliver actionable insights and business recommendations.',
    ],
  },
  {
    label: 'Business Analytics',
    value: 'Business Analytics',
    keywords: ['business analytics'],
    items: [
      'Collect, clean, and analyze business data to support decision-making.',
      'Develop interactive dashboards and reports using Excel and Power BI.',
      'Write SQL queries to extract, validate, and manage business data.',
      'Identify trends, patterns, and key performance indicators (KPIs).',
      'Assist in statistical analysis, predictive analytics, and business forecasting using Python.',
      'Collaborate with cross-functional teams to deliver actionable insights and business recommendations.',
    ],
  },
  {
    label: 'AI & Machine Learning',
    value: 'AI & Machine Learning',
    chip: 'AI / ML',
    keywords: ['ai', 'artificial intelligence', 'machine learning', 'ml', 'deep learning', 'nlp', 'llm', 'genai', 'computer vision'],
    items: [
      'Collect, preprocess, and engineer features from structured and unstructured datasets.',
      'Train, fine-tune, and evaluate machine learning models using Python, scikit-learn, or PyTorch.',
      'Conduct exploratory data analysis and visualize model metrics and performance trends.',
      'Optimize hyperparameters and validate models to improve accuracy and reduce overfitting.',
      'Assist in packaging and integrating trained models into REST APIs or demo applications.',
      'Document experiments, findings, and collaborate with mentors during technical reviews.',
    ],
  },
  {
    label: 'Full Stack Java',
    value: 'Full Stack Java Development',
    chip: 'Java',
    keywords: ['java', 'spring', 'j2ee', 'hibernate', 'jsp', 'servlet'],
    items: [
      'Design, develop, and test backend modules and RESTful APIs using Java and Spring Boot.',
      'Create and integrate responsive frontend interfaces with backend services.',
      'Write efficient SQL queries and manage relational database schemas and migrations.',
      'Perform debugging, unit testing, and code reviews to ensure clean, maintainable code.',
      'Use Git version control and follow Agile workflows for task tracking and delivery.',
      'Collaborate with trainers and team members to deploy and document project modules.',
    ],
  },
  {
    label: 'MERN / Web Development',
    value: 'MERN Stack Web Development',
    chip: 'MERN',
    keywords: ['mern', 'mean', 'react', 'next', 'node', 'express', 'mongo', 'javascript', 'typescript', 'web dev', 'frontend', 'full stack'],
    items: [
      'Build responsive, reusable UI components using modern HTML, CSS, JavaScript, and React.',
      'Develop and secure RESTful backend APIs using Node.js and Express.js.',
      'Design MongoDB / SQL schemas and perform CRUD operations with proper validation.',
      'Manage application state, API integration, and client-side error handling.',
      'Test across browsers and devices, optimize performance, and manage code with Git.',
      'Collaborate in team sprints to deliver, review, and deploy full-stack web features.',
    ],
  },
  {
    label: 'Python Full Stack',
    value: 'Python Full Stack Development',
    chip: 'Python',
    keywords: ['python', 'django', 'flask', 'fastapi'],
    items: [
      'Develop scalable backend services and RESTful APIs using Python (Django / Flask / FastAPI).',
      'Integrate web frontend views with server-side endpoints and dynamic data.',
      'Model relational databases, write optimized queries, and manage schema updates.',
      'Write clean, modular code along with unit tests and API documentation.',
      'Debug application issues, apply security best practices, and track changes using Git.',
      'Collaborate with mentors and cross-functional peers to deliver end-to-end project modules.',
    ],
  },
  {
    label: 'Cloud & DevOps',
    value: 'Cloud Computing & DevOps',
    chip: 'Cloud',
    keywords: ['cloud', 'devops', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'k8s', 'ci/cd', 'terraform', 'linux'],
    items: [
      'Assist in provisioning and configuring cloud infrastructure on AWS, Azure, or GCP.',
      'Containerize applications with Docker and support orchestration workflows using Kubernetes.',
      'Build and maintain automated CI/CD pipelines for testing and deployment.',
      'Monitor application logs, uptime, and performance metrics to troubleshoot issues.',
      'Apply IAM, networking, and security best practices across staging and lab environments.',
      'Document architecture diagrams, runbooks, and collaborate with engineering teams.',
    ],
  },
  {
    label: 'Cybersecurity',
    value: 'Cybersecurity & Ethical Hacking',
    keywords: ['cyber', 'security', 'ethical hack', 'pentest', 'infosec', 'soc', 'siem', 'network security'],
    items: [
      'Assist in vulnerability assessments, basic penetration testing, and risk identification.',
      'Monitor network traffic and review security logs to detect anomalous activity.',
      'Support access-control audits, endpoint hardening, and secure configuration checks.',
      'Document discovered vulnerabilities with clear remediation recommendations.',
      'Research emerging threats, CVEs, and industry security standards (OWASP, ISO 27001).',
      'Collaborate with mentors to prepare incident summaries and compliance reports.',
    ],
  },
  {
    label: 'Mobile App Development',
    value: 'Flutter Mobile App Development',
    keywords: ['mobile', 'flutter', 'react native', 'android', 'ios', 'kotlin', 'swift', 'dart'],
    items: [
      'Design and build smooth, responsive mobile screens following platform guidelines.',
      'Integrate REST APIs, authentication flows, and local offline data storage.',
      'Implement clean state management, navigation, and user input validation.',
      'Test and debug app performance across different screen sizes and OS versions.',
      'Use Git workflows and assist in preparing release builds and store assets.',
      'Collaborate with designers and mentors to refine UX and deliver sprint milestones.',
    ],
  },
  {
    label: 'Software Testing & QA',
    value: 'Software Testing & QA Automation',
    keywords: ['test', 'qa', 'quality assurance', 'selenium', 'playwright', 'cypress', 'automation'],
    items: [
      'Analyze requirements to design comprehensive test plans, scenarios, and test cases.',
      'Execute manual, functional, regression, and smoke testing across web/mobile builds.',
      'Develop and maintain automated test scripts using Selenium, Playwright, or Cypress.',
      'Validate REST APIs for accuracy, status codes, and edge-case handling.',
      'Log, prioritize, and verify defects with clear reproduction steps and evidence.',
      'Collaborate with developers during sprint reviews and prepare QA sign-off reports.',
    ],
  },
  {
    label: 'UI/UX Design',
    value: 'UI/UX Design',
    keywords: ['ui/ux', 'ui ', 'ux ', 'figma', 'design', 'graphic', 'wireframe', 'prototype'],
    items: [
      'Conduct user research, competitor analysis, and create clear user personas and flows.',
      'Design low- and high-fidelity wireframes and interactive prototypes in Figma.',
      'Build and maintain consistent design systems, typography, and reusable components.',
      'Perform usability testing and iterate on layouts based on user and mentor feedback.',
      'Prepare clean developer handoff specifications, spacing guides, and exported assets.',
      'Collaborate closely with engineers to ensure accurate visual implementation.',
    ],
  },
  {
    label: 'Embedded Systems & IoT',
    value: 'Embedded Systems & IoT',
    keywords: ['embedded', 'iot', 'arduino', 'esp32', 'raspberry', 'vlsi', 'robot', 'microcontroller', 'hardware'],
    items: [
      'Design and assemble circuit prototypes integrating sensors, actuators, and microcontrollers.',
      'Write and debug embedded firmware in C/C++ or MicroPython for hardware modules.',
      'Configure communication protocols (UART, SPI, I2C, MQTT, Wi-Fi/BLE) for data transfer.',
      'Perform bench testing, calibration, and troubleshooting of hardware-software interfaces.',
      'Connect device telemetry to cloud dashboards for real-time monitoring and analysis.',
      'Document schematics, bill of materials, and present project demos to mentors.',
    ],
  },
];

export const DEFAULT_RESPONSIBILITIES = TRACK_PRESETS[0].items;

function matchesKeyword(query, kw) {
  // Use word-boundary match for short tokens (2-3 chars) so "ai" doesn't match "blockchain"/"email"
  // and "ml" doesn't match "html"
  const clean = kw.trim();
  if (clean.length <= 3) {
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(query);
  }
  return query.includes(clean);
}

export function getResponsibilitiesForTrack(techFocus, tracksOverride = null) {
  const raw = (techFocus || '').trim();
  const q = raw.toLowerCase();
  const allTracks = Array.isArray(tracksOverride) ? tracksOverride : TRACK_PRESETS;
  const fallbackItems = allTracks[0]?.items || DEFAULT_RESPONSIBILITIES;
  const fallbackLabel = allTracks[0]?.label || TRACK_PRESETS[0].label;

  if (!q) {
    return { label: fallbackLabel, items: fallbackItems, isMatched: false };
  }

  for (const preset of allTracks) {
    const kws = Array.isArray(preset.keywords) ? preset.keywords : [];
    const nameMatch = preset.value && q === preset.value.trim().toLowerCase();
    if (nameMatch || kws.some((kw) => kw && matchesKeyword(q, kw))) {
      return { label: preset.label || preset.value, items: preset.items, isMatched: true };
    }
  }

  // Smart dynamic fallback tailored directly to any custom Technology Focus entered
  return {
    label: raw.length > 22 ? `${raw.slice(0, 22)}…` : raw,
    isMatched: true,
    items: [
      `Learn and apply core concepts, tools, and best practices in ${raw}.`,
      `Design, develop, and test practical project modules focused on ${raw}.`,
      'Troubleshoot technical issues, optimize workflows, and maintain clean documentation.',
      'Follow industry standards, version control practices, and project timelines.',
      'Participate in regular progress reviews, code/design walkthroughs, and mentor sessions.',
      'Collaborate with cross-functional teams to deliver a complete capstone project.',
    ],
  };
}
